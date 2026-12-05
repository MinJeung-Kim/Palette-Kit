// Studio 전역 상태 (.claude/rules/frontend.md 상태 관리).
// 팔레트 색·코드 문자열 같은 파생 값은 저장하지 않고 기준색·규칙에서 계산한다 (hooks/usePalette).
// 기준색에서 계산할 수 없는 팔레트(AI 후보·공유 링크)만 appliedPalette로 저장한다.
import { create } from 'zustand';

import type { AIErrorKind, ConnectionStatus } from '@/adapters/aiAdapter';
import type { ChatReply } from '@/adapters/chatReply';
import {
  type EditorPaneId,
  editorPaneOf,
  findFile,
  generatedPath,
  initialTabs,
  initialWorkspace,
  isRemovedBy,
  movedPath,
  type Workspace,
} from '@/core/workspace';
import type {
  AIProvider,
  ColorPalette,
  DesignCategory,
  HarmonyRule,
  HexColor,
  PreviewDevice,
} from '@/types/palettekit';

export const DEFAULT_BASE_COLOR: HexColor = '#3B82F6';

/** 기준색에서 계산하지 않고 적용한 팔레트. 텍스트 색은 재보정한 값이다. 저장하지 않는다. */
export interface AppliedPalette {
  source: 'ai' | 'shared';
  /** 팔레트 바에 보여 줄 이름 (AI 후보 이름). 공유 팔레트는 null */
  label: string | null;
  /** 적용한 후보 (`<메시지 id>:<후보 id>`). 공유 팔레트는 null */
  candidateKey: string | null;
  palette: ColorPalette;
}

/**
 * 채팅 안 안내 종류. AI 호출 실패 외에
 * parse-failed·invalid-response: 응답 검증 실패 / missing-key: 저장된 키를 읽지 못함 / key-cleared: 키 삭제로 중단
 */
export type ChatNoticeKind =
  AIErrorKind | 'parse-failed' | 'invalid-response' | 'missing-key' | 'key-cleared';

/** 대화 한 줄. template은 앱의 질문 템플릿이고, template·notice는 AI에 보내지 않는다. */
export type ChatEntry =
  | { id: number; role: 'template' }
  | { id: number; role: 'user'; text: string }
  | { id: number; role: 'assistant'; reply: ChatReply }
  | { id: number; role: 'notice'; kind: ChatNoticeKind; retryable: boolean };

/** 새로 붙일 대화. id는 스토어가 붙인다 (유니온 각 갈래에서 id만 뺀다). */
export type NewChatEntry = ChatEntry extends infer Entry
  ? Entry extends ChatEntry
    ? Omit<Entry, 'id'>
    : never
  : never;

/** AI 채팅 대화. 메모리에만 두고 새로고침·[새 대화] 시 지운다. */
export interface ChatState {
  entries: ChatEntry[];
  /** 응답을 기다리는 동안 받은 글자 수. 기다리지 않으면 null */
  receivedChars: number | null;
  nextId: number;
}

export const INITIAL_CHAT: ChatState = {
  entries: [{ id: 0, role: 'template' }],
  receivedChars: null,
  nextId: 1,
};

/**
 * 저장된 API 키의 화면 표시 정보. 키 원문은 apiKeyVault에만 있고 스토어에는 두지 않는다.
 */
export interface ApiKeyStatus {
  provider: AIProvider;
  model: string;
  /** 마스킹한 키 (예: `sk-...abcd`) */
  masked: string;
  remember: boolean;
}

/** 마지막 연결 테스트 결과. 어떤 키·모델을 확인했는지 마스킹 값으로 구분한다. 저장하지 않는다. */
export interface ConnectionCheck {
  provider: AIProvider;
  model: string;
  masked: string;
  status: ConnectionStatus;
}

/** 가운데 편집기 칸. 활성 표시는 마지막으로 사용한 칸에만 한다. */
export type { EditorPaneId };

interface EditorPane<T extends string> {
  tabs: T[];
  active: T | null;
}

interface StudioState {
  baseColor: HexColor;
  harmonyRule: HarmonyRule;
  category: DesignCategory;
  /** 프리뷰 안의 카테고리 이동 기록 (뒤로·앞으로) */
  history: DesignCategory[];
  historyIndex: number;
  device: PreviewDevice;
  /** 편집기 탭은 작업 공간 파일 경로다 */
  topPane: EditorPane<string>;
  bottomPane: EditorPane<string>;
  /** 마지막으로 파일을 열거나 클릭한 편집기 칸 */
  focusedPane: EditorPaneId;
  /** API 키 설정 여부와 표시 정보. null이면 키 없음 */
  apiKey: ApiKeyStatus | null;
  keyDialogOpen: boolean;
  connectionCheck: ConnectionCheck | null;
  /** AI 후보·공유 링크로 적용한 팔레트. null이면 기준색·조화 규칙으로 계산한 팔레트를 쓴다. */
  appliedPalette: AppliedPalette | null;
  chat: ChatState;
  /** 메모리 작업 공간. 새로고침하면 처음 상태로 돌아간다 (ADR 0009) */
  workspace: Workspace;
}

interface StudioActions {
  /** 기준색·조화 규칙을 바꾸면 적용한 팔레트를 버리고 색채학 팔레트로 돌아간다 */
  setBaseColor: (color: HexColor) => void;
  setHarmonyRule: (rule: HarmonyRule) => void;
  /** 팔레트를 적용한다. category가 있고 현재와 다르면 프리뷰도 그 카테고리로 이동한다. */
  applyPalette: (applied: AppliedPalette, category: DesignCategory | null) => void;
  clearAppliedPalette: () => void;
  appendChatEntry: (entry: NewChatEntry) => void;
  removeChatEntry: (id: number) => void;
  /** 응답 대기 시작·진행(받은 글자 수)·끝(null) */
  setChatProgress: (receivedChars: number | null) => void;
  resetChat: () => void;
  /** 카테고리 이동: 앞으로 기록을 버리고 새 기록을 쌓는다 */
  navigate: (category: DesignCategory) => void;
  goBack: () => void;
  goForward: () => void;
  setDevice: (device: PreviewDevice) => void;
  /** 작업 공간 파일을 알맞은 편집기 칸에서 연다 */
  openFile: (path: string) => void;
  /** 어느 칸에 있든 그 파일 탭을 닫는다 */
  closeFile: (path: string) => void;
  /** 작업 공간을 바꾼다. 이름을 바꾸거나 지운 항목이 있으면 열린 탭도 맞춘다 */
  updateWorkspace: (workspace: Workspace, change?: WorkspaceChange) => void;
  /** 작업 공간과 편집기 탭을 처음 상태로 되돌린다 */
  resetWorkspace: () => void;
  focusPane: (pane: EditorPaneId) => void;
  setApiKeyStatus: (status: ApiKeyStatus | null) => void;
  setKeyDialogOpen: (open: boolean) => void;
  setConnectionCheck: (check: ConnectionCheck | null) => void;
}

export type StudioStore = StudioState & StudioActions;

/** 열린 탭을 맞추려고 알려 주는 작업 공간 변경 */
export type WorkspaceChange = { renamed: { from: string; to: string } } | { removed: string };

function paneOf(tabs: string[]): EditorPane<string> {
  return { tabs, active: tabs[0] ?? null };
}

export const INITIAL_STUDIO_STATE: StudioState = {
  baseColor: DEFAULT_BASE_COLOR,
  harmonyRule: 'complementary',
  category: 'landing',
  history: ['landing'],
  historyIndex: 0,
  device: 'desktop',
  topPane: paneOf(initialTabs('landing').top),
  bottomPane: paneOf(initialTabs('landing').bottom),
  focusedPane: 'top',
  apiKey: null,
  keyDialogOpen: false,
  connectionCheck: null,
  appliedPalette: null,
  chat: INITIAL_CHAT,
  workspace: initialWorkspace(),
};

function openTab<T extends string>(pane: EditorPane<T>, tab: T): EditorPane<T> {
  return { tabs: pane.tabs.includes(tab) ? pane.tabs : [...pane.tabs, tab], active: tab };
}

/** 닫은 탭이 활성이면 오른쪽(없으면 왼쪽) 탭을 활성화한다 */
function closeTab<T extends string>(pane: EditorPane<T>, tab: T): EditorPane<T> {
  const index = pane.tabs.indexOf(tab);
  if (index === -1) return pane;
  const tabs = pane.tabs.filter((t) => t !== tab);
  const active = pane.active === tab ? (tabs[index] ?? tabs[index - 1] ?? null) : pane.active;
  return { tabs, active };
}

function mapPane(
  pane: EditorPane<string>,
  map: (path: string) => string | null,
): EditorPane<string> {
  const tabs = pane.tabs.flatMap((tab) => {
    const next = map(tab);
    return next === null ? [] : [next];
  });
  const active = pane.active === null ? null : map(pane.active);
  return { tabs, active: active !== null && tabs.includes(active) ? active : (tabs[0] ?? null) };
}

/** 카테고리를 바꾸면 위 편집기에 열린 이전 카테고리 HTML 탭을 새 카테고리 HTML로 바꾼다 */
function followCategory(
  state: Pick<StudioState, 'category' | 'workspace' | 'topPane'>,
  next: DesignCategory,
): Pick<StudioState, 'topPane'> {
  const from = generatedPath(state.workspace, { kind: 'html', category: state.category });
  const to = generatedPath(state.workspace, { kind: 'html', category: next });
  if (from === null || to === null || from === to || !state.topPane.tabs.includes(from)) {
    return { topPane: state.topPane };
  }
  return { topPane: mapPane(state.topPane, (tab) => (tab === from ? to : tab)) };
}

/** 카테고리 이동 기록: 앞으로 기록을 버리고 새 기록을 쌓는다. 같은 카테고리면 바꾸지 않는다. */
function navigateTo(
  state: Pick<StudioState, 'category' | 'history' | 'historyIndex' | 'workspace' | 'topPane'>,
  category: DesignCategory,
): Pick<StudioState, 'category' | 'history' | 'historyIndex' | 'topPane'> {
  if (category === state.category) {
    return {
      category,
      history: state.history,
      historyIndex: state.historyIndex,
      topPane: state.topPane,
    };
  }
  const history = [...state.history.slice(0, state.historyIndex + 1), category];
  return {
    category,
    history,
    historyIndex: history.length - 1,
    ...followCategory(state, category),
  };
}

/** 파일 트리에서 현재 파일로 표시할 탭: 마지막으로 사용한 편집기 칸의 활성 탭 */
export function currentFileOf(
  state: Pick<StudioState, 'topPane' | 'bottomPane' | 'focusedPane'>,
): string | null {
  return state.focusedPane === 'top' ? state.topPane.active : state.bottomPane.active;
}

export const useStudioStore = create<StudioStore>()((set) => ({
  ...INITIAL_STUDIO_STATE,
  setBaseColor: (baseColor) => set({ baseColor, appliedPalette: null }),
  setHarmonyRule: (harmonyRule) => set({ harmonyRule, appliedPalette: null }),
  applyPalette: (appliedPalette, category) =>
    set((state) => ({
      appliedPalette,
      ...(category === null ? {} : navigateTo(state, category)),
    })),
  clearAppliedPalette: () => set({ appliedPalette: null }),
  appendChatEntry: (entry) =>
    set(({ chat }) => ({
      chat: {
        ...chat,
        entries: [...chat.entries, { ...entry, id: chat.nextId }],
        nextId: chat.nextId + 1,
      },
    })),
  removeChatEntry: (id) =>
    set(({ chat }) => ({ chat: { ...chat, entries: chat.entries.filter((e) => e.id !== id) } })),
  setChatProgress: (receivedChars) => set(({ chat }) => ({ chat: { ...chat, receivedChars } })),
  resetChat: () => set({ chat: INITIAL_CHAT }),
  navigate: (category) => set((state) => navigateTo(state, category)),
  goBack: () =>
    set((state) => {
      const historyIndex = state.historyIndex - 1;
      const category = state.history[historyIndex];
      return category ? { historyIndex, category, ...followCategory(state, category) } : state;
    }),
  goForward: () =>
    set((state) => {
      const historyIndex = state.historyIndex + 1;
      const category = state.history[historyIndex];
      return category ? { historyIndex, category, ...followCategory(state, category) } : state;
    }),
  setDevice: (device) => set({ device }),
  openFile: (path) =>
    set((state) => {
      const file = findFile(state.workspace, path);
      if (!file) return state;
      return editorPaneOf(file) === 'top'
        ? { topPane: openTab(state.topPane, path), focusedPane: 'top' }
        : { bottomPane: openTab(state.bottomPane, path), focusedPane: 'bottom' };
    }),
  closeFile: (path) =>
    set((state) => ({
      topPane: closeTab(state.topPane, path),
      bottomPane: closeTab(state.bottomPane, path),
    })),
  updateWorkspace: (workspace, change) =>
    set((state) => {
      if (!change) return { workspace };
      const map =
        'renamed' in change
          ? (path: string) => movedPath(path, change.renamed.from, change.renamed.to)
          : (path: string) => (isRemovedBy(path, change.removed) ? null : path);
      return {
        workspace,
        topPane: mapPane(state.topPane, map),
        bottomPane: mapPane(state.bottomPane, map),
      };
    }),
  resetWorkspace: () =>
    set((state) => {
      const tabs = initialTabs(state.category);
      return {
        workspace: initialWorkspace(),
        topPane: paneOf(tabs.top),
        bottomPane: paneOf(tabs.bottom),
      };
    }),
  focusPane: (focusedPane) => set({ focusedPane }),
  setApiKeyStatus: (apiKey) => set({ apiKey }),
  setKeyDialogOpen: (keyDialogOpen) => set({ keyDialogOpen }),
  setConnectionCheck: (connectionCheck) => set({ connectionCheck }),
}));
