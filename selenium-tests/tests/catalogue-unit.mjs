// node --test selenium-tests/tests/catalogue-unit.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";

const read = path => readFileSync(new URL("../../src/" + path, import.meta.url), "utf8");

test("publication and inventory refresh public paths only after successful writes", async () => {
  const paths = [];
  let ok = true;
  const modules = {
    "next/cache": { revalidatePath: path => paths.push(path) },
    "next/navigation": {},
    "../api": { mutate: async () => ({ ok, data: { data: { stock: 1 } } }) },
  };
  const actions = {};
  const code = ts.transpile(read("app/admin/products/actions.ts"), {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
  });
  runInNewContext(code, { exports: actions, require: id => modules[id], FormData });
  const form = new FormData();
  form.set("id", "test");
  form.set("delta", "1");
  form.set("reason", "test");
  for (const action of [() => actions.setPublication("test", "published"), () => actions.adjustStock(null, form)]) {
    paths.length = 0;
    ok = false;
    await action();
    assert.deepEqual(paths, []);
    ok = true;
    await action();
    for (const path of ["/", "/products", "/products/[slug]", "/[category]", "/cart"]) {
      assert.ok(paths.includes(path), path);
    }
  }
});

test("small sage and muted text retains AA contrast on storefront surfaces", () => {
  const css = read("app/globals.css");
  function luminance(name) {
    const hex = css.match(new RegExp("--" + name + ": #([a-f0-9]{6})", "i"))[1];
    return hex.match(/../g).reduce((sum, pair, i) => {
      const channel = parseInt(pair, 16) / 255;
      const linear = channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
      return sum + linear * [0.2126, 0.7152, 0.0722][i];
    }, 0);
  }
  for (const ink of ["brand-accent", "text-muted"]) {
    for (const paper of ["canvas", "canvas-subtle", "surface", "surface-tint"]) {
      const ratio = (luminance(paper) + 0.05) / (luminance(ink) + 0.05);
      assert.ok(ratio >= 4.5, ink + " / " + paper + " = " + ratio);
    }
  }
});
