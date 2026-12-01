"use strict";

globalThis.createWriterDiagnostics = (css, context) => ({
  dropReply() {},
  holdReply() {
    return new Promise(resolve => setTimeout(resolve, 400));
  },
  loadEvent(document) {
    return document.getEvents().getByName("OnLoad")
      .find(property => property.Name === "Script")?.Value;
  },
  workerError() {
    throw new Error("검증용 Worker 오류");
  },
  selectText(document, { text }) {
    const search = document.createSearchDescriptor();
    search.setSearchString(text);
    const found = document.findFirst(search);
    if (!found) throw new Error("검증용 문자열을 찾지 못했습니다.");
    const cursor = document.getCurrentController().getViewCursor();
    cursor.gotoRange(found.getStart(), false);
    cursor.gotoRange(found.getEnd(), true);
    return cursor.getString();
  },
  pdf(document, data, exportFile) {
    exportFile("evidence.pdf", "writer_pdf_Export");
  },
  updateIndexes(document) {
    const indexes = document.getDocumentIndexes();
    const count = indexes.getCount();
    for (let index = 0; index < count; index++) indexes.getByIndex(index).update();
    return count;
  },
  inspect(document) {
    const window = document.getCurrentController().getFrame().getContainerWindow();
    const device = window.getToolkit().createScreenCompatibleDevice(1, 1);
    const fonts = [...new Set(device.getFontDescriptors().map(font => font.Name))].sort();
    const provider = context.getServiceManager().createInstanceWithContext("com.sun.star.configuration.ConfigurationProvider", context);
    const commands = provider.createInstanceWithArguments("com.sun.star.configuration.ConfigurationAccess", [
      new css.beans.PropertyValue({ Name: "nodepath", Value: "/org.openoffice.Office.UI.GenericCommands/UserInterface/Popups" }),
    ]);
    return {
      fonts,
      formatMenu: commands.getByName(".uno:FormatMenu").getPropertyValue("Label"),
      text: document.getText().getString(),
    };
  },
});
