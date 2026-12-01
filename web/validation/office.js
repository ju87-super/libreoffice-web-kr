"use strict";

Module.zetajs.then(zetajs => {
  const css = zetajs.uno.com.sun.star;
  const context = zetajs.getUnoComponentContext();
  const desktop = css.frame.Desktop.create(context);
  const port = zetajs.mainPort;
  const dispatch = context.getServiceManager().createInstanceWithContext("com.sun.star.frame.DispatchHelper", context);
  const diagnostics = globalThis.createWriterDiagnostics?.(css, context);
  const editCommands = {
    enter: ".uno:InsertPara",
    backspace: ".uno:SwBackspace",
    undo: ".uno:Undo",
    redo: ".uno:Redo",
  };
  let document;
  let documentId;
  let listener;

  function property(Name, Value) {
    return new css.beans.PropertyValue({ Name, Value });
  }

  function execute(command, args = []) {
    dispatch.executeDispatch(document.getCurrentController().getFrame(), command, "", 0, args);
  }

  function openDocument(source, nextId) {
    const short = value => new zetajs.Any(zetajs.type.short, value);
    const args = [
      property("Silent", true),
      property("MacroExecutionMode", short(0)),
      property("UpdateDocMode", short(0)),
    ];
    if (source) args.unshift(property("FilterName", "writer8"));
    const replacement = desktop.loadComponentFromURL(source ? `file://${source}` : "private:factory/swriter", "_blank", 0, args);
    if (!replacement) throw new Error("Writer에서 문서를 열지 못했습니다.");
    let nextListener;
    try {
      replacement.getCurrentController().getFrame().getContainerWindow().FullScreen = true;
      try {
        nextListener = zetajs.unoObject([zetajs.type.interface(css.util.XModifyListener)], {
          modified: () => port.postMessage({ event: "modified", documentId: nextId }),
          disposing() {},
        });
        replacement.addModifyListener(nextListener);
      } catch {
        nextListener = null;
      }
      if (document) {
        // Keep the old listener attached if closing is vetoed.
        document.close(true);
        listener = null;
      }
      document = replacement;
      documentId = nextId;
      listener = nextListener;
    } catch (error) {
      replacement.close(true);
      throw error;
    }
    return { watchesChanges: Boolean(listener) };
  }

  function exportFile(name, filter) {
    document.storeToURL(`file:///tmp/office/${name}`, [
      property("FilterName", filter),
      property("Overwrite", true),
    ]);
  }

  function caret() {
    try {
      const controller = document.getCurrentController();
      const point = controller.getViewCursor().getPosition();
      const zoom = controller.getViewSettings().getPropertyValue("ZoomValue");
      return { x: point.X, y: point.Y, zoom };
    } catch {
      return null;
    }
  }

  port.onmessage = async ({ data }) => {
    try {
      let result;
      if (data.documentId !== documentId) throw new Error("현재 문서의 요청이 아닙니다.");
      switch (data.command) {
        case "open":
          result = openDocument(data.source, data.nextDocumentId);
          break;
        case "modified":
          result = document.isModified();
          break;
        case "caret":
          result = caret();
          break;
        case "insertText":
          execute(".uno:InsertText", [property("Text", data.text)]);
          break;
        case "editKey":
          if (!Object.hasOwn(editCommands, data.key)) throw new Error("지원하지 않는 입력 명령입니다.");
          execute(editCommands[data.key]);
          break;
        case "moveCursor": {
          const cursor = document.getCurrentController().getViewCursor();
          result = data.left ? cursor.goLeft(1, data.extend) : cursor.goRight(1, data.extend);
          break;
        }
        case "save":
          exportFile("output.odt", "writer8");
          break;
        default:
          if (!diagnostics || !Object.hasOwn(diagnostics, data.command)) {
            throw new Error("지원하지 않는 Writer 명령입니다.");
          }
          if (data.command === "dropReply") return;
          result = await diagnostics[data.command](document, data, exportFile);
      }
      if (data.followCaret && ["insertText", "editKey", "moveCursor"].includes(data.command)) result = caret();
      port.postMessage({ id: data.id, result });
    } catch (error) {
      port.postMessage({ id: data.id, error: String(error) });
    }
  };
  port.postMessage({ ready: true });
});
