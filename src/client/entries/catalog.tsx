import { render } from "preact";
import { CatalogApp, type CatalogData } from "../components/CatalogApp";
import { createMessages, MessagesProvider } from "../i18n";
import { bootstrapPage, readEmbeddedJson } from "./bootstrap";
import "../styles/index.css";

const root = document.getElementById("wqf-root");
const data = readEmbeddedJson<CatalogData>("wqf-catalog-data");
const ui = bootstrapPage();
if (root !== null && data !== undefined) {
  render(
    <MessagesProvider messages={createMessages(ui?.messages)}>
      <CatalogApp data={data} />
    </MessagesProvider>,
    root,
  );
}
