import path from "node:path";
import {
  buildGuhMcpServerEntry,
  GUH_MCP_SERVER_KEY,
  readTemplateFile,
  resolvePackageRoot,
  type BuildMcpEntryOptions,
} from "./utils.js";

export interface GenericMountBundle {
  mcpJsonSnippet: string;
  ruleTemplatePath: string;
  ruleMarkdown: string;
}

export async function generateGenericMountBundle(
  options: BuildMcpEntryOptions = {},
): Promise<GenericMountBundle> {
  const entry = buildGuhMcpServerEntry(options);
  const mcpJsonSnippet = JSON.stringify(
    {
      mcpServers: {
        [GUH_MCP_SERVER_KEY]: entry,
      },
    },
    null,
    2,
  );
  const ruleTemplatePath = path.join(resolvePackageRoot(), "templates", "RULE.generic.md");
  const ruleMarkdown = await readTemplateFile("RULE.generic.md");

  return {
    mcpJsonSnippet,
    ruleTemplatePath,
    ruleMarkdown,
  };
}
