const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");

const srcRoot = path.resolve(__dirname, "../src");

function loadTs(relPath, imports = {}, globals = {}) {
  const source = fs.readFileSync(path.join(srcRoot, relPath), "utf8");
  const js = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const box = {
    exports: {},
    require: (key) => {
      if (key in imports) return imports[key];
      throw new Error(`Unexpected import "${key}" while loading ${relPath}`);
    },
    FormData: globalThis.FormData,
    Blob: globalThis.Blob,
    File: globalThis.File,
    ...globals,
  };
  vm.runInNewContext(js, box);
  return box.exports;
}

test("buildMultipartFormData skips empty FileList/null and renames file keys safely", () => {
  class MockFileList {
    constructor(items = []) {
      items.forEach((item, idx) => {
        this[idx] = item;
      });
      this.length = items.length;
    }
  }

  const { buildMultipartFormData } = loadTs(
    "utils/form-data.ts",
    {},
    { FileList: MockFileList },
  );

  const sampleFile = new globalThis.File(["hello"], "poster.jpg", { type: "image/jpeg" });
  const fd = buildMultipartFormData(
    {
      title: "Dune 2",
      durationMinutes: 166,
      posterFile: new MockFileList([]),
      bannerFile: new MockFileList([sampleFile]),
      imageFile: sampleFile,
      posterUrl: "http://should-be-omitted",
      emptyNull: null,
      emptyUndef: undefined,
    },
    {
      fileFields: ["posterFile", "bannerFile", "imageFile"],
      omitFields: ["posterUrl"],
      renameFields: { imageFile: "imageUrl" },
    },
  );

  assert.equal(fd.get("title"), "Dune 2");
  assert.equal(fd.get("durationMinutes"), "166");
  assert.equal(fd.get("posterFile"), null, "Empty FileList must never serialize as '{}'");
  assert.ok(fd.get("bannerFile") instanceof globalThis.File);
  assert.ok(fd.get("imageUrl") instanceof globalThis.File);
  assert.equal(fd.get("imageFile"), null);
  assert.equal(fd.get("posterUrl"), null);
  assert.equal(fd.get("emptyNull"), null);
});

test("isRecordActive normalizes backend boolean, numeric, and string active flags", () => {
  const { isRecordActive, getInitials } = loadTs("utils/format.ts");

  assert.equal(isRecordActive(true), true);
  assert.equal(isRecordActive(1), true);
  assert.equal(isRecordActive("1"), true);
  assert.equal(isRecordActive("true"), true);
  assert.equal(isRecordActive(false), false);
  assert.equal(isRecordActive(0), false);
  assert.equal(isRecordActive("0"), false);
  assert.equal(isRecordActive(null), false);
  assert.equal(isRecordActive(undefined), false);

  assert.equal(getInitials("Nguyễn Văn An"), "NA");
  assert.equal(getInitials("Admin"), "AD");
  assert.equal(getInitials("", "NV"), "NV");
});

test("getYouTubeEmbedUrl parses watch, short, shorts, and embed URLs", () => {
  const { getYouTubeEmbedUrl } = loadTs("utils/youtube.ts");

  assert.equal(
    getYouTubeEmbedUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ"),
    "https://www.youtube.com/embed/dQw4w9WgXcQ",
  );
  assert.equal(
    getYouTubeEmbedUrl("https://youtu.be/dQw4w9WgXcQ", { autoplay: true }),
    "https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=1",
  );
  assert.equal(
    getYouTubeEmbedUrl("https://www.youtube.com/shorts/dQw4w9WgXcQ"),
    "https://www.youtube.com/embed/dQw4w9WgXcQ",
  );
  assert.equal(
    getYouTubeEmbedUrl("https://example.com/not-youtube", { strictYouTubeOnly: true }),
    null,
  );
  assert.equal(getYouTubeEmbedUrl(""), null);
});

test("Auth endpoints match Spring Boot AuthController verify paths", () => {
  const authSource = fs.readFileSync(
    path.join(srcRoot, "types/data/auth/auth.ts"),
    "utf8",
  );
  assert.ok(
    authSource.includes('"/auth/register/verify"'),
    "register must hit /auth/register/verify",
  );
  assert.ok(
    !authSource.includes('"/auth/register/client"'),
    "legacy 404 path /auth/register/client must not exist",
  );
  assert.ok(authSource.includes('"/auth/forgot/verify"'));
  assert.ok(authSource.includes('"/auth/password/verify"'));
});

test("MovieGenreList Vietnamese labels align with enum values without off-by-one shift", () => {
  const movieSource = fs.readFileSync(
    path.join(srcRoot, "types/data/movie/movie.ts"),
    "utf8",
  );
  assert.match(movieSource, /value:\s*MovieGenre\.ACTION,\s*label:\s*"Hành động"/);
  assert.match(movieSource, /value:\s*MovieGenre\.ADVENTURE,\s*label:\s*"Phiêu lưu"/);
  assert.match(movieSource, /value:\s*MovieGenre\.ANIMATION,\s*label:\s*"Hoạt hình"/);
  assert.match(movieSource, /value:\s*MovieGenre\.HORROR,\s*label:\s*"Kinh dị"/);
  assert.ok(
    !movieSource.includes('"/movies/get-movie-detail/'),
    "removed guaranteed-404 legacy movie detail fallback",
  );
  assert.ok(
    !movieSource.includes('"/movies/update-movie/'),
    "removed guaranteed-404 legacy movie update fallback",
  );
});

test("Public movies and news queries send backend-aligned pagination parameters", () => {
  const moviePublicSource = fs.readFileSync(
    path.join(srcRoot, "types/data/movie-public/movie-public.ts"),
    "utf8",
  );
  assert.match(
    moviePublicSource,
    /getAllMovieStatus\s*\(\s*perPage\s*=\s*100\s*\)/,
    "getAllMovieStatus must default to perPage=100 to avoid 15-movie truncation",
  );

  const postSource = fs.readFileSync(
    path.join(srcRoot, "types/data/post/post.ts"),
    "utf8",
  );
  assert.ok(
    postSource.includes("pageSize"),
    "ClientPostController expects pageSize parameter",
  );

  const scheduleSource = fs.readFileSync(
    path.join(srcRoot, "types/data/staff/schedule/schedule.ts"),
    "utf8",
  );
  assert.ok(scheduleSource.includes('"/staff/schedule/my"'));
  assert.ok(
    !scheduleSource.includes('"/staff/my-shifts"'),
    "removed guaranteed-404 /staff/my-shifts fallback",
  );
});
