import {
  CODES,
  DEFAULT_GRID_SIZE,
  KEYS,
  MOBILE_ACTION_BUTTON_BG,
  arrayToMap,
} from "@excalidraw/common";

import {
  CaptureUpdateAction,
  LinearElementEditor,
  duplicateElements,
  getCommonBounds,
  getNonDeletedElements,
  getSelectedElements,
  getSelectionStateForElements,
  syncMovedIndices,
} from "@excalidraw/element";

import type { OrderedExcalidrawElement } from "@excalidraw/element/types";

import { ToolButton } from "../components/ToolButton";
import { DuplicateIcon } from "../components/icons";

import { t } from "../i18n";
import { isSomeElementSelected } from "../scene";
import { getShortcutKey } from "../shortcut";

import { useStylesPanelMode } from "../components/App";

import { register } from "./register";

import type { AppClassProperties, AppState } from "../types";
import type { ActionResult } from "./types";

type DuplicateDirection = "normal" | "right";

const duplicateSelectedElements = (
  elements: readonly OrderedExcalidrawElement[],
  appState: AppState,
  formData: any,
  app: AppClassProperties,
  direction: DuplicateDirection,
): ActionResult => {
  if (appState.selectedElementsAreBeingDragged) {
    return false;
  }

  // duplicate selected point(s) if editing a line
  if (appState.selectedLinearElement?.isEditing) {
    // TODO: Invariants should be checked here instead of duplicateSelectedPoints()
    try {
      const newAppState = LinearElementEditor.duplicateSelectedPoints(
        appState,
        app.scene,
      );

      return {
        elements,
        appState: newAppState,
        captureUpdate: CaptureUpdateAction.IMMEDIATELY,
      };
    } catch {
      return false;
    }
  }

  const selectedElements = getSelectedElements(elements, appState, {
    includeBoundTextElement: true,
    includeElementsInFrames: true,
  });

  let offsetX = 0;
  if (direction === "right") {
    const [minX, , maxX] = getCommonBounds(
      selectedElements,
      arrayToMap(elements),
    );
    offsetX = maxX - minX + DEFAULT_GRID_SIZE;
  }

  let { duplicatedElements, elementsWithDuplicates } = duplicateElements({
    type: "in-place",
    elements,
    idsOfElementsToDuplicate: arrayToMap(selectedElements),
    appState,
    randomizeSeed: true,
    overrides: ({ origElement, origIdToDuplicateId }) => {
      const duplicateFrameId =
        origElement.frameId && origIdToDuplicateId.get(origElement.frameId);

      if (direction === "right") {
        return {
          x: origElement.x + offsetX,
          y: origElement.y,
          frameId: duplicateFrameId ?? origElement.frameId,
        };
      }

      return {
        x: origElement.x + DEFAULT_GRID_SIZE / 2,
        y: origElement.y + DEFAULT_GRID_SIZE / 2,
        frameId: duplicateFrameId ?? origElement.frameId,
      };
    },
  });

  if (app.props.onDuplicate && elementsWithDuplicates) {
    const mappedElements = app.props.onDuplicate(
      elementsWithDuplicates,
      elements,
    );
    if (mappedElements) {
      elementsWithDuplicates = mappedElements;
    }
  }

  return {
    elements: syncMovedIndices(
      elementsWithDuplicates,
      arrayToMap(duplicatedElements),
    ),
    appState: {
      ...appState,
      ...getSelectionStateForElements(
        duplicatedElements,
        getNonDeletedElements(elementsWithDuplicates),
        appState,
      ),
    },
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  };
};

export const actionDuplicateSelection = register({
  name: "duplicateSelection",
  label: "labels.duplicateSelection",
  icon: DuplicateIcon,
  trackEvent: { category: "element" },
  perform: (elements, appState, formData, app) =>
    duplicateSelectedElements(elements, appState, formData, app, "normal"),
  keyTest: (event) => event[KEYS.CTRL_OR_CMD] && event.key === KEYS.D,
  PanelComponent: ({ elements, appState, updateData, app }) => {
    const isMobile = useStylesPanelMode() === "mobile";

    return (
      <ToolButton
        type="button"
        icon={DuplicateIcon}
        title={`${t("labels.duplicateSelection")} — ${getShortcutKey(
          "CtrlOrCmd+D",
        )}`}
        aria-label={t("labels.duplicateSelection")}
        onClick={() => updateData(null)}
        disabled={
          !isSomeElementSelected(getNonDeletedElements(elements), appState)
        }
        style={{
          ...(isMobile && appState.openPopup !== "compactOtherProperties"
            ? MOBILE_ACTION_BUTTON_BG
            : {}),
        }}
      />
    );
  },
});

export const actionDuplicateSelectionToRight = register({
  name: "duplicateSelectionToRight",
  label: "labels.duplicateSelectionToRight",
  icon: DuplicateIcon,
  trackEvent: { category: "element" },
  perform: (elements, appState, formData, app) =>
    duplicateSelectedElements(elements, appState, formData, app, "right"),
  keyTest: (event) =>
    !event[KEYS.CTRL_OR_CMD] &&
    !event.shiftKey &&
    event.altKey &&
    event.code === CODES.D,
});
