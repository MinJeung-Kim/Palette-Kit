// Studio 전역 상태 (.claude/rules/frontend.md 상태 관리).
// 팔레트 색·코드 문자열 같은 파생 값은 저장하지 않고 기준색·규칙에서 계산한다 (hooks/usePalette).
// 기준색에서 계산할 수 없는 팔레트(AI 후보·공유 링크)만 appliedPalette로 저장한다.
import { create } from 'zustand';

import type { AIErrorKind, ConnectionStatus } from '@/adapters/aiAdapter';
import type { ChatReply } from '@/adapters/chatReply';
import { generateHarmonyPalette } from '@/core/colorEngine';
import { type PaletteRole, setPaletteColor as setPaletteEditColor } from '@/core/paletteEdit';
import {
  activateTab,
  closeTab as closeEditorTab,
  createEditorLayout,
  type EditorLayout,
  focusGroup as focusEditorGroup,
  groupOfPath,
  mapPaths,
  moveTab as moveEditorTab,
  openPath,
  resizeSplit,
  type SplitSide,
  splitWithTab,
} from '@/core/editorLayout';
import { wireframeFileName } from '@/core/wireframeSource';
import {
  extensionOf,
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

/** 기준색에서 계산하지 않고 적용한 팔레트: AI 후보, 공유 링크, 컬러 패드로 직접 고친 팔레트. 저장하지 않는다. */
export interface AppliedPalette {
  source: 'ai' | 'shared' | 'custom';
  /** AI 후보 이름. 그 밖에는 null */
  label: string | null;
  /** 적용한 후보 (`<메시지 id>:<후보 id>`). 그 밖에는 null */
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

/**
 * 로그인 상태. 이메일만 두고 액세스 토큰은 API 클라이언트 메모리에만 있다 (.claude/rules/frontend.md).
 * checking: 처음 열 때 리프레시 쿠키로 세션을 되살리는 중
 */
export type AccountState =
  { status: 'checking' } | { status: 'signed-out' } | { status: 'signed-in'; email: string };

interface StudioState {
  baseColor: HexColor;
  harmonyRule: HarmonyRule;
  category: DesignCategory;
  /** 프리뷰가 실행하는 작업 공간 HTML 경로. 지워졌으면 프리뷰가 안내를 보여 준다 */
  previewPage: string;
  /** 프리뷰에서 실행한 페이지 기록 (뒤로·앞으로) */
  history: string[];
  historyIndex: number;
  device: PreviewDevice;
  /** 편집기 칸 배치와 칸마다 열린 탭(작업 공간 파일 경로). 새로고침하면 처음 배치다 (#43) */
  editor: EditorLayout;
  /** API 키 설정 여부와 표시 정보. null이면 키 없음 */
  apiKey: ApiKeyStatus | null;
  keyDialogOpen: boolean;
  connectionCheck: ConnectionCheck | null;
  account: AccountState;
  /** AI 후보·공유 링크·컬러 패드로 적용한 팔레트. null이면 기준색·조화 규칙으로 계산한 팔레트를 쓴다. */
  appliedPalette: AppliedPalette | null;
  /** 컬러 패드로 직접 고른 역할. 이 역할의 색은 자동 보정하지 않는다 (#42) */
  manualRoles: readonly PaletteRole[];
  chat: ChatState;
  /** 메모리 작업 공간. 새로고침하면 처음 상태로 돌아간다 (ADR 0009) */
  workspace: Workspace;
}

interface StudioActions {
  /** 조화 규칙을 바꾸면 적용한 팔레트를 버리고 색채학 팔레트로 돌아간다 */
  setHarmonyRule: (rule: HarmonyRule) => void;
  /** 팔레트를 적용한다. category가 있고 현재와 다르면 프리뷰도 그 카테고리로 이동한다. */
  applyPalette: (applied: AppliedPalette, category: DesignCategory | null) => void;
  /** 컬러 패드로 역할 하나의 색을 직접 고친다. 배경이면 직접 고치지 않은 글자 색을 다시 보정한다 */
  setPaletteColor: (role: PaletteRole, color: HexColor) => void;
  appendChatEntry: (entry: NewChatEntry) => void;
  removeChatEntry: (id: number) => void;
  /** 응답 대기 시작·진행(받은 글자 수)·끝(null) */
  setChatProgress: (receivedChars: number | null) => void;
  resetChat: () => void;
  goBack: () => void;
  goForward: () => void;
  setDevice: (device: PreviewDevice) => void;
  /** 파일을 연다: 이미 열린 칸이면 그 탭으로, 아니면 마지막으로 쓴 칸에. HTML이면 프리뷰도 그 페이지로 간다 */
  openFile: (path: string) => void;
  /** 칸의 탭을 누름: 그 칸·탭을 활성화한다. HTML이면 프리뷰도 그 페이지로 간다 */
  selectTab: (groupId: string, path: string) => void;
  /** 칸의 탭을 닫는다. 칸이 비면 그 칸을 닫는다 (하나 남으면 유지) */
  closeTab: (groupId: string, path: string) => void;
  /** 탭을 칸 안에서 순서 바꾸기·다른 칸으로 옮기기 */
  moveTab: (path: string, from: string, to: string, index?: number) => void;
  /** 탭을 칸 가장자리로 옮겨 새 칸으로 나누기 (최대 4칸) */
  splitTab: (path: string, from: string, target: string, side: SplitSide) => void;
  /** 나눈 칸의 비율 */
  resizeEditorSplit: (splitId: string, sizes: number[]) => void;
  focusGroup: (groupId: string) => void;
  /** 작업 공간을 바꾼다. 이름을 바꾸거나 지운 항목이 있으면 열린 탭도 맞춘다 */
  updateWorkspace: (workspace: Workspace, change?: WorkspaceChange) => void;
  /** 작업 공간과 편집기 탭을 처음 상태로 되돌린다 */
  resetWorkspace: () => void;
  setApiKeyStatus: (status: ApiKeyStatus | null) => void;
  setKeyDialogOpen: (open: boolean) => void;
  setConnectionCheck: (check: ConnectionCheck | null) => void;
  setAccount: (account: AccountState) => void;
}

export type StudioStore = StudioState & StudioActions;

/** 열린 탭을 맞추려고 알려 주는 작업 공간 변경 */
export type WorkspaceChange = { renamed: { from: string; to: string } } | { removed: string };

function initialEditor(category: DesignCategory): EditorLayout {
  return createEditorLayout(initialTabs(category));
}

export const INITIAL_STUDIO_STATE: StudioState = {
  baseColor: DEFAULT_BASE_COLOR,
  harmonyRule: 'complementary',
  category: 'landing',
  previewPage: wireframeFileName('landing'),
  history: [wireframeFileName('landing')],
  historyIndex: 0,
  device: 'desktop',
  editor: initialEditor('landing'),
  apiKey: null,
  keyDialogOpen: false,
  connectionCheck: null,
  account: { status: 'checking' },
  appliedPalette: null,
  manualRoles: [],
  chat: INITIAL_CHAT,
  workspace: initialWorkspace(),
};

type PageState = Pick<
  StudioState,
  'category' | 'workspace' | 'editor' | 'previewPage' | 'history' | 'historyIndex'
>;

const HTML_EXTENSIONS = ['html', 'htm'];

export function isHtmlPath(path: string): boolean {
  return HTML_EXTENSIONS.includes(extensionOf(path));
}

/** 출력 HTML이면 그 카테고리 */
function categoryOfPage(workspace: Workspace, path: string): DesignCategory | null {
  const origin = findFile(workspace, path)?.origin;
  return origin?.kind === 'html' ? origin.category : null;
}

/**
 * 프리뷰 페이지를 바꾼다. 파일이 있으면 편집기에서 연다(열려 있으면 그 탭, 아니면 마지막으로 쓴 칸).
 * editor를 넘기면 그 배치에서 연다. 출력 HTML이면 카테고리도 맞춘다.
 */
function showPage(
  state: PageState,
  path: string,
  history: Pick<StudioState, 'history' | 'historyIndex'>,
  editor: EditorLayout = state.editor,
): Partial<StudioState> {
  const exists = findFile(state.workspace, path) !== undefined;
  return {
    ...history,
    previewPage: path,
    category: categoryOfPage(state.workspace, path) ?? state.category,
    editor: exists ? openPath(editor, path) : editor,
  };
}

/** 새 페이지로 이동: 앞으로 기록을 버리고 새 기록을 쌓는다. 같은 페이지면 기록을 쌓지 않는다 */
function pushPage(state: PageState, path: string, editor?: EditorLayout) {
  if (path === state.previewPage) {
    const { history, historyIndex } = state;
    return showPage(state, path, { history, historyIndex }, editor);
  }
  const history = [...state.history.slice(0, state.historyIndex + 1), path];
  return showPage(state, path, { history, historyIndex: history.length - 1 }, editor);
}

/** 카테고리 이동: 열려 있는 지금 카테고리 HTML 탭을 새 카테고리 HTML 탭으로 바꿔 연다 */
function navigateTo(state: PageState, category: DesignCategory): Partial<StudioState> {
  const from = generatedPath(state.workspace, { kind: 'html', category: state.category });
  const to =
    generatedPath(state.workspace, { kind: 'html', category }) ?? wireframeFileName(category);
  const replace =
    from !== null &&
    from !== to &&
    groupOfPath(state.editor, from) !== null &&
    groupOfPath(state.editor, to) === null;
  const editor = replace
    ? mapPaths(state.editor, (tab) => (tab === from ? to : tab))
    : state.editor;
  return { ...pushPage(state, to, editor), category };
}

/** 기록의 다른 칸으로 이동 (뒤로·앞으로) */
function moveInHistory(state: PageState, step: number): Partial<StudioState> {
  const historyIndex = state.historyIndex + step;
  const path = state.history[historyIndex];
  return path === undefined ? {} : showPage(state, path, { history: state.history, historyIndex });
}

/** 파일 트리에서 현재 파일로 표시할 탭: 마지막으로 쓴 편집기 칸의 활성 탭 */
export function currentFileOf(state: Pick<StudioState, 'editor'>): string | null {
  return state.editor.groups[state.editor.focused]?.active ?? null;
}

export const useStudioStore = create<StudioStore>()((set) => ({
  ...INITIAL_STUDIO_STATE,
  setHarmonyRule: (harmonyRule) => set({ harmonyRule, appliedPalette: null, manualRoles: [] }),
  applyPalette: (appliedPalette, category) =>
    set((state) => ({
      appliedPalette,
      manualRoles: [],
      ...(category === null ? {} : navigateTo(state, category)),
    })),
  setPaletteColor: (role, color) =>
    set((state) => {
      const current =
        state.appliedPalette?.palette ?? generateHarmonyPalette(state.baseColor, state.harmonyRule);
      const next = setPaletteEditColor(
        { palette: current, manualRoles: state.manualRoles },
        role,
        color,
      );
      return {
        appliedPalette: {
          source: 'custom',
          label: null,
          candidateKey: null,
          palette: next.palette,
        },
        manualRoles: next.manualRoles,
      };
    }),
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
  goBack: () => set((state) => moveInHistory(state, -1)),
  goForward: () => set((state) => moveInHistory(state, 1)),
  setDevice: (device) => set({ device }),
  openFile: (path) =>
    set((state) => {
      if (!findFile(state.workspace, path)) return state;
      return isHtmlPath(path) ? pushPage(state, path) : { editor: openPath(state.editor, path) };
    }),
  selectTab: (groupId, path) =>
    set((state) => {
      const editor = activateTab(state.editor, groupId, path);
      return isHtmlPath(path) && findFile(state.workspace, path)
        ? pushPage({ ...state, editor }, path, editor)
        : { editor };
    }),
  closeTab: (groupId, path) =>
    set((state) => ({ editor: closeEditorTab(state.editor, groupId, path) })),
  moveTab: (path, from, to, index) =>
    set((state) => ({ editor: moveEditorTab(state.editor, path, from, to, index) })),
  splitTab: (path, from, target, side) =>
    set((state) => ({ editor: splitWithTab(state.editor, path, from, target, side) })),
  resizeEditorSplit: (splitId, sizes) =>
    set((state) => ({ editor: resizeSplit(state.editor, splitId, sizes) })),
  focusGroup: (groupId) => set((state) => ({ editor: focusEditorGroup(state.editor, groupId) })),
  updateWorkspace: (workspace, change) =>
    set((state) => {
      if (!change) return { workspace };
      const map =
        'renamed' in change
          ? (path: string) => movedPath(path, change.renamed.from, change.renamed.to)
          : (path: string) => (isRemovedBy(path, change.removed) ? null : path);
      // 지운 페이지는 기록에 남겨 프리뷰가 "파일이 없습니다"를 보여 준다
      const movePage = 'renamed' in change ? map : (path: string) => path;
      return {
        workspace,
        editor: mapPaths(state.editor, map),
        previewPage: movePage(state.previewPage) ?? state.previewPage,
        history: state.history.map((path) => movePage(path) ?? path),
      };
    }),
  resetWorkspace: () =>
    set((state) => {
      const page = wireframeFileName(state.category);
      return {
        workspace: initialWorkspace(),
        editor: initialEditor(state.category),
        previewPage: page,
        history: [page],
        historyIndex: 0,
      };
    }),
  setApiKeyStatus: (apiKey) => set({ apiKey }),
  setKeyDialogOpen: (keyDialogOpen) => set({ keyDialogOpen }),
  setConnectionCheck: (connectionCheck) => set({ connectionCheck }),
  setAccount: (account) => set({ account }),
}));
