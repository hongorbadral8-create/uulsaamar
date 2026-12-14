export type SceneId = 'hero' | 'director_message' | 'details_location';

export interface SceneDefinition {
  id: SceneId;
  label: string;
  autoAdvanceMs: number | null;
}

export const INVITATION_SCENES: readonly SceneDefinition[] = [
  { id: 'hero', label: 'Урилга', autoAdvanceMs: 16000 },
  { id: 'director_message', label: 'Захирлын үг', autoAdvanceMs: 18000 },
  { id: 'details_location', label: 'Байршил ба Цаг', autoAdvanceMs: null },
] as const;

export function isFirstScene(currentIndex: number): boolean {
  return currentIndex <= 0;
}

export function isLastScene(
  currentIndex: number,
  total: number = INVITATION_SCENES.length
): boolean {
  if (total <= 0) return true;
  return currentIndex >= total - 1;
}

export function getNextSceneIndex(
  currentIndex: number,
  total: number = INVITATION_SCENES.length
): number {
  if (total <= 0) return 0;
  return Math.min(total - 1, Math.max(0, currentIndex + 1));
}

export function getPrevSceneIndex(
  currentIndex: number,
  total: number = INVITATION_SCENES.length
): number {
  if (total <= 0) return 0;
  return Math.max(0, Math.min(total - 1, currentIndex - 1));
}

export function shouldAutoAdvanceScene(
  sceneIndex: number,
  isAutoPlayEnabled: boolean,
  isPausedByInteraction: boolean
): boolean {
  if (!isAutoPlayEnabled || isPausedByInteraction) return false;
  if (isLastScene(sceneIndex)) return false;
  const scene = INVITATION_SCENES[sceneIndex];
  return Boolean(scene && scene.autoAdvanceMs !== null && scene.autoAdvanceMs > 0);
}
