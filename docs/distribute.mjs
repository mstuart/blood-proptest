import { execFileSync } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { marked } from "marked";

// Keep private files, dependency caches and build output out of the archives.
const files = [
  ".github/workflows/check.yml",
  ".gitignore",
  "LICENSE",
  "README.md",
  "blood-lint.json",
  "docs/.gitignore",
  "docs/biome.jsonc",
  "docs/build.mjs",
  "docs/distribute.mjs",
  "docs/package-lock.json",
  "docs/package.json",
  "docs/pages/api.md",
  "docs/pages/guide.md",
  "docs/pages/start.md",
  "docs/playwright.config.mjs",
  "docs/public/app.js",
  "docs/public/demo.js",
  "docs/public/logo.svg",
  "docs/public/style.css",
  "docs/public/theme.js",
  "docs/serve.mjs",
  "docs/tests/site.spec.mjs",
  "examples/bytes_tests.blood",
  "examples/grid_tests.blood",
  "examples/package.blood",
  "examples/pairs_tests.blood",
  "examples/shrink_tests.blood",
  "examples/text_tests.blood",
  "package.blood",
  "package.lock",
  "scripts/check-examples.sh",
  "src/choices.blood",
  "src/combine.blood",
  "src/combine_tests.blood",
  "src/numbers.blood",
  "src/numbers_tests.blood",
  "src/product.blood",
  "src/product_tests.blood",
  "src/runner.blood",
  "src/runner_tests.blood",
  "src/strings.blood",
];
const examples = files.filter((file) => file.startsWith("examples/"));
const snippets = new Set(
  await Promise.all(
    examples.map(async (file) =>
      (await readFile(`../${file}`, "utf8")).trimEnd()
    )
  )
);

// A changed example must also update every article where it appears.
await Promise.all(
  files
    .filter((name) => name.endsWith(".md"))
    .map(async (file) => {
      const source = await readFile(`../${file}`, "utf8");
      for (const block of marked.lexer(source)) {
        if (
          block.type === "code" &&
          (block.lang === "blood" || block.lang === "json") &&
          !snippets.has(block.text.trimEnd())
        ) {
          throw new Error(
            `Example in ${file} does not match a tested file in examples/.`
          );
        }
      }
    })
);

function zip(entries) {
  return execFileSync("zip", ["-q", "-X", "-", ...entries], {
    cwd: "..",
    stdio: ["ignore", "pipe", "inherit"],
  });
}

await writeFile("dist/blood-proptest-0.1.0.zip", zip(files));
await writeFile(
  "dist/blood-proptest-examples-0.1.0.zip",
  zip(["LICENSE", ...examples])
);
