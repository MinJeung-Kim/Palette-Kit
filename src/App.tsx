import { isPreviewView } from './core/previewState';
import { PreviewWindow } from './components/preview/PreviewWindow/PreviewWindow';
import { Workspace } from './components/layout/Workspace/Workspace';

/** `?view=preview`로 열리면 프리뷰 새 탭 화면, 아니면 작업 공간을 보여 준다 */
export function App() {
  return isPreviewView(window.location.search) ? <PreviewWindow /> : <Workspace />;
}
