"use strict";

Module.zetajs.then(zetajs => {
  const css = zetajs.uno.com.sun.star;
  const context = zetajs.getUnoComponentContext();
  const desktop = css.frame.Desktop.create(context);
  const port = zetajs.mainPort;
  const dispatch = context.getServiceManager().createInstanceWithContext("com.sun.star.frame.DispatchHelper", context);
  let document;

  function insertText(text) {
    const frame = document.getCurrentController().getFrame();
    dispatch.executeDispatch(frame, ".uno:InsertText", "", 0, [property("Text", text)]);
  }

  function openDocument(source) {
    const short = value => new zetajs.Any(zetajs.type.short, value);
    const replacement = desktop.loadComponentFromURL(`file://${source}`, "_blank", 0, [
      property("FilterName", "writer8"),
      property("Silent", true),
      property("MacroExecutionMode", short(0)),
      property("UpdateDocMode", short(0)),
    ]);
    if (!replacement) throw new Error("Writer에서 ODT 문서를 열지 못했습니다.");
    try {
      replacement.getCurrentController().getFrame().getContainerWindow().FullScreen = true;
      if (document) document.close(true);
      document = replacement;
    } catch (error) {
      replacement.close(true);
      throw error;
    }
  }

  function property(Name, Value) {
    return new css.beans.PropertyValue({ Name, Value });
  }

  function exportFile(name, filter) {
    document.storeToURL(`file:///tmp/office/${name}`, [
      property("FilterName", filter),
      property("Overwrite", true),
    ]);
  }

  port.onmessage = ({ data }) => {
    try {
      let result;
      switch (data.command) {
        case "open":
          openDocument(data.source);
          break;
        case "modified":
          result = document.isModified();
          break;
        case "insertText":
          insertText(data.text);
          break;
        case "moveCursor": {
          const cursor = document.getCurrentController().getViewCursor();
          result = data.left ? cursor.goLeft(1, data.extend) : cursor.goRight(1, data.extend);
          break;
        }
        case "selectText": {
          const search = document.createSearchDescriptor();
          search.setSearchString(data.text);
          const found = document.findFirst(search);
          if (!found) throw new Error("검증용 문자열을 찾지 못했습니다.");
          const cursor = document.getCurrentController().getViewCursor();
          cursor.gotoRange(found.getStart(), false);
          cursor.gotoRange(found.getEnd(), true);
          result = cursor.getString();
          break;
        }
        case "save":
          exportFile("output.odt", "writer8");
          break;
        case "pdf":
          exportFile("evidence.pdf", "writer_pdf_Export");
          break;
        case "updateIndexes": {
          const indexes = document.getDocumentIndexes();
          result = indexes.getCount();
          for (let index = 0; index < result; index++) indexes.getByIndex(index).update();
          break;
        }
        case "inspect": {
          const window = document.getCurrentController().getFrame().getContainerWindow();
          const device = window.getToolkit().createScreenCompatibleDevice(1, 1);
          const fonts = [...new Set(device.getFontDescriptors().map(font => font.Name))].sort();
          const provider = context.getServiceManager().createInstanceWithContext("com.sun.star.configuration.ConfigurationProvider", context);
          const commands = provider.createInstanceWithArguments("com.sun.star.configuration.ConfigurationAccess",
            [property("nodepath", "/org.openoffice.Office.UI.GenericCommands/UserInterface/Popups")]);
          const formatMenu = commands.getByName(".uno:FormatMenu").getPropertyValue("Label");
          result = { fonts, formatMenu, text: document.getText().getString() };
          break;
        }
        default:
          throw new Error("지원하지 않는 검증 명령입니다.");
      }
      port.postMessage({ id: data.id, result });
    } catch (error) {
      port.postMessage({ id: data.id, error: String(error) });
    }
  };
  port.postMessage({ ready: true });
});
