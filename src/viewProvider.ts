import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import * as vscode from "vscode";

export class LabViewProvider implements vscode.WebviewViewProvider {
  private view?: vscode.WebviewView;
  private hidden = false;

  constructor(private readonly context: vscode.ExtensionContext) {}

  resolveWebviewView(view: vscode.WebviewView): void {
    this.view = view;
    const webRoot = this.resolveRoot("webRoot", "KotobaLabWeb", "index.html");
    const dataRoot = this.resolveRoot("dataRoot", "KotobaLabData", "catalog.json");
    view.webview.options = {
      enableScripts: true,
      localResourceRoots: [vscode.Uri.file(webRoot), vscode.Uri.file(dataRoot)],
    };
    view.webview.html = this.html(view.webview, webRoot, dataRoot);
    view.webview.onDidReceiveMessage((message: { type?: string }) => {
      if (message?.type === "toggleHidden") this.toggleHidden();
      if (message?.type === "ready") this.postHidden();
    });
    view.onDidDispose(() => {
      this.view = undefined;
    });
  }

  toggleHidden(): void {
    this.hidden = !this.hidden;
    this.postHidden();
  }

  private postHidden(): void {
    void this.view?.webview.postMessage({ type: "setHidden", hidden: this.hidden });
  }

  private resolveRoot(setting: "webRoot" | "dataRoot", sibling: string, marker: string): string {
    const configured = vscode.workspace.getConfiguration("kotobalab").get<string>(setting)?.trim();
    const candidates = [
      configured ? path.resolve(configured) : "",
      path.resolve(this.context.extensionPath, "..", sibling),
      path.resolve(this.context.extensionPath, sibling),
      path.resolve("C:\\Work\\Project\\Japanese", sibling),
    ].filter(Boolean);
    return candidates.find((candidate) => fs.existsSync(path.join(candidate, marker))) ?? candidates[0];
  }

  private html(webview: vscode.Webview, webRoot: string, dataRoot: string): string {
    const nonce = randomBytes(16).toString("base64");
    const css = webview.asWebviewUri(vscode.Uri.file(path.join(webRoot, "assets", "app.css")));
    const js = webview.asWebviewUri(vscode.Uri.file(path.join(webRoot, "assets", "app.js")));
    const dataBase = webview.asWebviewUri(vscode.Uri.file(dataRoot)).toString();
    const csp = [
      "default-src 'none'",
      `img-src ${webview.cspSource} data:`,
      `style-src ${webview.cspSource} 'unsafe-inline'`,
      `script-src 'nonce-${nonce}' ${webview.cspSource}`,
      `font-src ${webview.cspSource}`,
      `connect-src ${webview.cspSource}`,
    ].join("; ");
    const template = fs.readFileSync(path.join(webRoot, "index.html"), "utf8");
    return template
      .replace('<html lang="zh-CN">', '<html lang="zh-CN" data-host="vscode">')
      .replace("<head>", `<head>\n<meta http-equiv="Content-Security-Policy" content="${csp}">`)
      .replace('href="/assets/app.css"', `href="${css}"`)
      .replace('src="/assets/app.js"', `nonce="${nonce}" src="${js}"`)
      .replace("<script>", `<script nonce="${nonce}">window.KOTOBALAB_HOST="vscode";window.KOTOBALAB_DATA_BASE=${JSON.stringify(dataBase)};`);
  }
}
