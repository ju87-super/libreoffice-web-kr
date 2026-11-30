"use strict";

Module.zetajs.then(zetajs => {
  const css = zetajs.uno.com.sun.star;
  const context = zetajs.getUnoComponentContext();
  const desktop = css.frame.Desktop.create(context);
  const port = zetajs.mainPort;
  let document;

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
          if (document) document.close(true);
          document = null;
          document = desktop.loadComponentFromURL("file:///tmp/office/input.odt", "_default", 0, []);
          if (!document) throw new Error("Writer에서 ODT 문서를 열지 못했습니다.");
          document.getCurrentController().getFrame().getContainerWindow().FullScreen = true;
          break;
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
      port.postMessage({ result });
    } catch (error) {
      port.postMessage({ error: String(error) });
    }
  };
  port.postMessage({ ready: true });
});
