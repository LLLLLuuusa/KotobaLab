import * as vscode from "vscode";
import { LabViewProvider } from "./viewProvider";

export function activate(context: vscode.ExtensionContext): void {
  const provider = new LabViewProvider(context);
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider("kotobalab.study", provider, {
      webviewOptions: { retainContextWhenHidden: true },
    }),
    vscode.commands.registerCommand("kotobalab.toggleHidden", () => provider.toggleHidden()),
  );
}

export function deactivate(): void {}
