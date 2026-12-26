import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse as parseYaml } from "yaml";
import { buildJournalPlan } from "./planner.js";
import { type DeepPartial, type JournalConfig, resolveConfig } from "./schema.js";

interface CliArgs {
  configPath: string;
  outPath: string;
  planOnly: boolean;
  pngDir: string | null;
}

function parseArgs(argv: string[]): CliArgs {
  let configPath = "presets/hobonichi-weeks.yaml";
  let outPath = "out/journal.pdf";
  let planOnly = false;
  let pngDir: string | null = null;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--config" || arg === "-c") {
      configPath = argv[++i] ?? configPath;
    } else if (arg === "--out" || arg === "-o") {
      outPath = argv[++i] ?? outPath;
    } else if (arg === "--plan-only") {
      planOnly = true;
    } else if (arg === "--png-dir") {
      pngDir = argv[++i] ?? null;
    } else if (arg === "--help" || arg === "-h") {
      console.log(`Usage: journal-cli [options]
  -c, --config <path>   Path to journal YAML or JSON config (default: presets/hobonichi-weeks.yaml)
  -o, --out <path>      Output PDF path (default: out/journal.pdf)
      --plan-only       Write resolved plan JSON without compiling PDF
      --png-dir <dir>   Also render PNG previews via pdftoppm into <dir>`);
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  return { configPath, outPath, planOnly, pngDir };
}

function main(): void {
  const args = parseArgs(process.argv.slice(2));
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

  const absConfig = path.resolve(process.cwd(), args.configPath);
  const absOut = path.resolve(process.cwd(), args.outPath);
  mkdirSync(path.dirname(absOut), { recursive: true });

  const rawText = readFileSync(absConfig, "utf8");
  const rawParsed = (
    /\.json$/i.test(absConfig) ? JSON.parse(rawText) : parseYaml(rawText)
  ) as DeepPartial<JournalConfig>;
  const config = resolveConfig(rawParsed);
  const plan = buildJournalPlan(config);

  // Always stage plan.json inside repoRoot/out/.plans so --out outside repoRoot never escapes Typst --root.
  const plansDir = path.join(repoRoot, "out", ".plans");
  mkdirSync(plansDir, { recursive: true });
  const baseName = path.basename(absOut, path.extname(absOut));
  const planPath = path.join(plansDir, `${baseName}.plan.json`);
  writeFileSync(planPath, JSON.stringify(plan, null, 2), "utf8");

  if (args.planOnly) {
    console.log(`Wrote plan (${plan.spreads.length} spreads) -> ${planPath}`);
    return;
  }

  const relPlanFromRoot = "/" + path.relative(repoRoot, planPath).split(path.sep).join("/");
  const mainTyp = path.join(repoRoot, "templates", "main.typ");
  const fontsDir = path.join(repoRoot, "assets", "fonts");

  const startMs = Date.now();
  execFileSync(
    "typst",
    [
      "compile",
      "--root",
      repoRoot,
      "--font-path",
      fontsDir,
      "--ignore-system-fonts",
      "--input",
      `plan=${relPlanFromRoot}`,
      mainTyp,
      absOut,
    ],
    { stdio: "inherit" },
  );
  const elapsedMs = Date.now() - startMs;
  console.log(
    `Generated ${absOut} (${plan.spreads.length} spreads, ${config.paper.width_mm}x${config.paper.height_mm}mm, mode=${config.paper.page_mode}) in ${elapsedMs}ms`,
  );

  if (args.pngDir) {
    const absPngDir = path.resolve(process.cwd(), args.pngDir);
    mkdirSync(absPngDir, { recursive: true });
    const prefix = path.join(absPngDir, baseName);
    execFileSync("pdftoppm", ["-png", "-r", "150", absOut, prefix], { stdio: "inherit" });
    console.log(`Rendered PNG previews -> ${absPngDir}`);
  }
}

main();
