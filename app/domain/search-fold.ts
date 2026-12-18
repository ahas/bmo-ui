import { useWidth } from "./screen";

import type { Ref } from "vue";

// The least room a search box stands in; under it the search folds to a button.
export const SEARCH_FOLDS_UNDER_PX = 240;

export function searchFolds(room: number): boolean {
  return room < SEARCH_FOLDS_UNDER_PX;
}

// Whether the search at this place folds, read off the place's own width. Until it is measured the box stands.
export function useSearchFolds(element: () => HTMLElement | null | undefined): Ref<boolean> {
  const room = useWidth(element, Number.POSITIVE_INFINITY);

  return computed(() => searchFolds(room.value));
}
