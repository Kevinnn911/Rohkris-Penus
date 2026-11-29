// File: app/composables/useFormBuilder.ts

import { ref } from "vue";

import type { FormDefinition, FormSettings } from "#shared/types/forms";
import {
  builderReducer,
  initialBuilderState,
  type BuilderAction,
  type BuilderState,
} from "#shared/utils/forms/builder-reducer";

/**
 * Composable state builder formulir admin berbasis reducer murni.
 */
export function useFormBuilder(
  initialDefinition: FormDefinition | null,
  initialSettings: FormSettings | null,
) {
  const state = ref<BuilderState>(initialBuilderState(initialDefinition, initialSettings));

  function dispatch(action: BuilderAction): void {
    state.value = builderReducer(state.value, action);
  }

  function resetFromServer(
    definition: FormDefinition | null,
    settings: FormSettings | null,
  ): void {
    state.value = initialBuilderState(definition, settings);
  }

  return {
    state,
    dispatch,
    resetFromServer,
  };
}
