function pathSegment(value) {
  if (typeof value !== "string" || !value.trim() || value === "." || value === "..") {
    throw new Error("内容栏目或条目标识无效");
  }
  return encodeURIComponent(value).replace(/[!'()*]/g, character =>
    "%" + character.charCodeAt(0).toString(16).toUpperCase(),
  );
}

function itemNumber(index) {
  return String(index + 1).padStart(2, "0");
}

export function separatePageMarkdown(source) {
  const snapshot = structuredClone(source);
  const markdown = new Map();
  const occupiedPaths = new Set();

  function save(record, field, file) {
    const body = record?.[field];
    if (typeof body !== "string" || !body.trim()) return;
    const key = file.toLowerCase();
    if (occupiedPaths.has(key)) throw new Error(`Markdown 内容路径重复 ${file}`);
    occupiedPaths.add(key);
    markdown.set(file, body);
    record[field] = { markdownFile: file };
  }

  function saveDescriptions(items, directory) {
    (items ?? []).forEach((item, index) => {
      save(item, "description", `${directory}/${itemNumber(index)}-description.md`);
    });
  }

  function saveSubsections(subsections, directory) {
    for (const subsection of subsections ?? []) {
      const prefix = `${directory}/${pathSegment(subsection.id)}`;
      save(subsection, "intro", `${prefix}/introduction.md`);
      save(subsection, "body", `${prefix}/body.md`);
      saveDescriptions(subsection.items, `${prefix}/items`);
    }
  }

  // 提取通用页面的正文，保留标题和联系方式等结构化字段。
  save(snapshot.hero, "detail", "pages/home/introduction.md");
  save(snapshot.hero, "featureText", "pages/home/feature.md");
  save(snapshot, "contact", "pages/contact/body.md");
  save(snapshot.contactDetails, "extra", "pages/contact/details.md");
  for (const section of ["team", "research", "outcomes", "news", "other", "contact"]) {
    save(snapshot.sectionIntros, section, `pages/${section}/introduction.md`);
  }
  for (const field of ["researchNote", "focusIntro", "papersIntro", "galleryIntro", "tableIntro"]) {
    const filename = field.replace(/[A-Z]/g, character => "-" + character.toLowerCase());
    save(snapshot.pageText, field, `pages/shared/${filename}.md`);
  }

  (snapshot.members ?? []).forEach((member, index) => {
    save(member, "focus", `team/members/${itemNumber(index)}-focus.md`);
  });
  for (const direction of snapshot.directions ?? []) {
    const prefix = `research/${pathSegment(direction.slug)}`;
    save(direction, "summary", `${prefix}/summary.md`);
    save(direction, "equation", `${prefix}/equation.md`);
    (direction.topics ?? []).forEach((topic, index) => {
      save(topic, "detail", `${prefix}/topics/${itemNumber(index)}-detail.md`);
    });
    saveDescriptions(direction.papers, `${prefix}/papers`);
    saveSubsections(direction.subsections, `${prefix}/subsections`);
  }

  // 归档说明和培养材料独立编辑，表格与新闻记录沿用原结构。
  save(snapshot.siteChrome, "journalsIntro", "outcomes/publications/journals-introduction.md");
  for (const archive of snapshot.archives ?? []) {
    const directory = archive.homeAnchor === "news" || archive.homeAnchor === "other"
      ? `pages/${archive.homeAnchor}`
      : "outcomes";
    const prefix = `${directory}/${pathSegment(archive.slug)}`;
    save(archive, "description", `${prefix}/description.md`);
    save(archive, "summary", `${prefix}/summary.md`);
    save(archive, "publicationIntro", `${prefix}/publication-introduction.md`);
    saveSubsections(archive.subsections, `${prefix}/subsections`);
  }
  for (const section of snapshot.customSections ?? []) {
    const prefix = section.id === "education" ? "education" : `pages/custom/${pathSegment(section.id)}`;
    save(section, "intro", `${prefix}/introduction.md`);
    save(section, "body", `${prefix}/body.md`);
    saveDescriptions(section.items, `${prefix}/items`);
    saveSubsections(section.subsections, `${prefix}/subsections`);
  }

  return { snapshot, markdown };
}
