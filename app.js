const LABELS = [
  {
    key: "story",
    name: "故事劇情",
    hint: "所有與劇情相關的內容：世界觀設定、角色背景故事、任務線等。"
  },
  {
    key: "controls",
    group: "遊戲玩法",
    name: "操作手感",
    hint: "移動的流暢度、操作回饋的靈敏度。"
  },
  {
    key: "combat_mechanics",
    group: "遊戲玩法",
    name: "戰鬥機制",
    hint: "戰鬥相關要素：生命值、魔力條，以及玩家可運用的技能、能力、法術、武器、裝備、道具等。"
  },
  {
    key: "gameplay_mechanics",
    group: "遊戲玩法",
    name: "遊戲機制",
    hint: "其他不屬於上述分類的玩法內容，例如經濟系統、重生機制、整體遊戲循環。"
  },
  {
    key: "enemy_boss_design",
    group: "遊戲玩法",
    name: "敵人／頭目設計",
    hint: "敵人或頭目的招式、生命值、傷害。"
  },
  {
    key: "difficulty",
    group: "遊戲玩法",
    name: "遊戲難度",
    hint: "遊戲的困難程度。"
  },
  {
    key: "level_design",
    group: "遊戲玩法",
    name: "關卡設計",
    hint: "場景中的敵人配置、跳躍關卡挑戰、死亡後重返頭目的路程。"
  },
  {
    key: "music",
    name: "音樂／配樂",
    hint: ""
  },
  {
    key: "art_visuals",
    name: "美術／視覺",
    hint: "場景與角色的美術設計。"
  },
  {
    key: "performance",
    name: "效能表現",
    hint: "遊戲執行是否順暢：有無卡頓或延遲。"
  },
  {
    key: "joke_review",
    name: "搞笑／玩梗評論",
    hint: "ASCII 圖案、複製貼上的梗文、非認真的評論。",
    zero: "否",
    one: "是"
  }
];

const DEFAULT_CHOICE_TEXT = { zero: "負評", one: "好評" };

const elements = {
  importFile: document.querySelector("#import-file"),
  importLabelsFile: document.querySelector("#import-labels-file"),
  importLabelsButton: document.querySelector("#import-labels-button"),
  exportButton: document.querySelector("#export-button"),
  emptyState: document.querySelector("#empty-state"),
  reviewView: document.querySelector("#review-view"),
  bottomBar: document.querySelector("#bottom-bar"),
  avatar: document.querySelector("#avatar"),
  authorName: document.querySelector("#author-name"),
  reviewPosition: document.querySelector("#review-position"),
  reviewStats: document.querySelector("#review-stats"),
  reviewText: document.querySelector("#review-text"),
  labelGrid: document.querySelector("#label-grid"),
  ratingSlider: document.querySelector("#rating-slider"),
  ratingValue: document.querySelector("#rating-value"),
  previousButton: document.querySelector("#previous-button"),
  nextButton: document.querySelector("#next-button"),
  doneButton: document.querySelector("#done-button"),
  doneButtonText: document.querySelector("#done-button-text"),
  progressText: document.querySelector("#progress-text"),
  progressPercent: document.querySelector("#progress-percent"),
  progressFill: document.querySelector("#progress-fill"),
  progressTrack: document.querySelector(".progress-track"),
  toast: document.querySelector("#toast")
};

let reviews = [];
let currentIndex = 0;
let sourceName = "steam_reviews";
let autoDownloadedThresholds = new Set();
let toastTimer;
let hasUnsavedChanges = false;

function parseImport(text) {
  const trimmed = text.trim();
  if (!trimmed) throw new Error("檔案為空");

  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed);
      return Array.isArray(parsed) ? parsed : [parsed];
    } catch (error) {
      // Fall through to JSONL parsing.
    }
  }

  const lines = trimmed.split(/\r?\n/).filter((line) => line.trim());
  if (!lines.length) throw new Error("檔案沒有可讀取的資料");
  return lines.map((line, index) => {
    try {
      return JSON.parse(line);
    } catch {
      throw new Error(`第 ${index + 1} 行不是有效的 JSON`);
    }
  });
}

function hasCommentBody(row) {
  return typeof row.review === "string" || typeof row.comment === "string";
}

function isLabelFile(rows) {
  return rows.length > 0 && rows.every((row) => row
    && typeof row === "object"
    && !Array.isArray(row)
    && !hasCommentBody(row)
    && Object.prototype.hasOwnProperty.call(row, "comment_id")
    && Object.keys(row).every((key) => key === "comment_id"
      || key === "rating"
      || key === "done"
      || LABELS.some((label) => label.key === key)));
}

function formatTimestamp(timestamp) {
  if (!timestamp) return "";
  const date = new Date(Number(timestamp) * 1000);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("zh-TW", { dateStyle: "medium", timeStyle: "short" });
}

function formatPlaytime(minutes) {
  if (!Number.isFinite(Number(minutes))) return "";
  const hours = Math.floor(Number(minutes) / 60);
  return hours > 0 ? `遊玩 ${hours} 小時` : `遊玩不到 1 小時`;
}

function isDone(review) {
  return review?.done === true;
}

function firstUnfinishedIndex() {
  const index = reviews.findIndex((review) => !isDone(review));
  return index === -1 ? 0 : index;
}

function getCommentId(review) {
  const id = review.recommendationid ?? review.comment_id ?? review.commentid;
  return id === undefined || id === null || id === "" ? null : String(id);
}

function labelledCount() {
  return reviews.reduce((count, review) => count + (isDone(review) ? 1 : 0), 0);
}

function toggleDone() {
  const review = reviews[currentIndex];
  if (!review) return;
  review.done = !isDone(review);
  hasUnsavedChanges = true;
  renderReview();
  updateProgress();
  showToast(review.done ? "已標記為完成" : "已取消完成標記");
}

function buildLabelRows() {
  elements.labelGrid.replaceChildren();

  let currentGroup = null;
  let container = elements.labelGrid;

  for (const label of LABELS) {
    const group = label.group ?? null;
    if (group !== currentGroup) {
      currentGroup = group;
      if (group) {
        const block = document.createElement("div");
        block.className = "label-group";

        const title = document.createElement("div");
        title.className = "label-group-title";
        title.textContent = group;

        const inner = document.createElement("div");
        inner.className = "label-grid label-group-grid";

        block.append(title, inner);
        elements.labelGrid.append(block);
        container = inner;
      } else {
        container = elements.labelGrid;
      }
    }

    const row = document.createElement("div");
    row.className = "label-row";

    const meta = document.createElement("div");
    meta.className = "label-meta";

    const name = document.createElement("div");
    name.className = "label-name";
    name.textContent = label.name;
    meta.append(name);

    if (label.hint) {
      const hint = document.createElement("div");
      hint.className = "label-hint";
      hint.textContent = label.hint;
      meta.append(hint);
    }

    const actions = document.createElement("div");
    actions.className = "label-actions";

    for (const choice of [
      { value: 0, text: `0：${label.zero ?? DEFAULT_CHOICE_TEXT.zero}` },
      { value: 1, text: `1：${label.one ?? DEFAULT_CHOICE_TEXT.one}` }
    ]) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "chip";
      chip.dataset.key = label.key;
      chip.dataset.value = String(choice.value);
      chip.textContent = choice.text;
      chip.addEventListener("click", () => setBinaryLabel(label.key, choice.value));
      actions.append(chip);
    }

    row.append(meta, actions);
    container.append(row);
  }
}

function setBinaryLabel(key, value) {
  if (!reviews[currentIndex]) return;
  const review = reviews[currentIndex];
  if (review[key] === value) {
    delete review[key];
    hasUnsavedChanges = true;
  } else {
    if (review[key] !== value) hasUnsavedChanges = true;
    review[key] = value;
  }
  renderReview();
  updateProgress();
}

function setRating(value) {
  if (!reviews[currentIndex]) return;
  if (reviews[currentIndex].rating !== Number(value)) hasUnsavedChanges = true;
  reviews[currentIndex].rating = Number(value);
  renderReview();
  updateProgress();
}

function renderReview() {
  if (!reviews.length) return;

  const review = reviews[currentIndex];
  const author = review.author || {};
  elements.authorName.textContent = `Steam 使用者 ${author.steamid || ""}`.trim();
  elements.reviewPosition.textContent =
    `#${(currentIndex + 1).toLocaleString()} / ${reviews.length.toLocaleString()}`;

  if (typeof review.voted_up === "boolean") {
    elements.avatar.textContent = review.voted_up ? "👍" : "👎";
    elements.avatar.classList.toggle("recommended", review.voted_up);
    elements.avatar.classList.toggle("not-recommended", !review.voted_up);
    elements.avatar.setAttribute("aria-label", review.voted_up ? "推薦此遊戲" : "不推薦此遊戲");
  } else {
    elements.avatar.textContent = "S";
    elements.avatar.classList.remove("recommended", "not-recommended");
    elements.avatar.removeAttribute("aria-label");
  }

  const stats = [];
  const playtime = formatPlaytime(author.playtime_forever);
  if (playtime) stats.push(playtime);
  if (author.num_reviews) stats.push(`發表過 ${author.num_reviews} 則評論`);
  const date = formatTimestamp(review.timestamp_created);
  if (date) stats.push(date);
  elements.reviewStats.textContent = stats.join(" · ");
  elements.reviewText.textContent = review.review || "(沒有評論內容)";

  for (const chip of elements.labelGrid.querySelectorAll(".chip")) {
    const selected = review[chip.dataset.key] === Number(chip.dataset.value);
    chip.classList.toggle("selected", selected);
  }

  const rating = Number.isInteger(review.rating) ? review.rating : 3;
  elements.ratingSlider.value = String(rating);
  elements.ratingValue.textContent = `${rating} / 5`;

  const done = isDone(review);
  elements.doneButton.classList.toggle("is-done", done);
  elements.doneButton.setAttribute("aria-pressed", String(done));
  elements.doneButtonText.textContent = done ? "已完成" : "標記完成";

  elements.previousButton.disabled = currentIndex === 0;
  elements.nextButton.disabled = currentIndex === reviews.length - 1;
  elements.nextButton.querySelector("span:first-child").textContent =
    currentIndex === reviews.length - 1 ? "結束" : "下一則";
}

function updateProgress() {
  const count = labelledCount();
  const percent = reviews.length ? Math.round((count / reviews.length) * 100) : 0;
  elements.progressText.textContent = `已完成 ${count} / ${reviews.length}`;
  elements.progressPercent.textContent = `${percent}%`;
  elements.progressFill.style.width = `${percent}%`;
  elements.progressTrack.setAttribute("aria-valuenow", String(percent));

  for (let threshold = 10; threshold <= 100; threshold += 10) {
    if (percent >= threshold && !autoDownloadedThresholds.has(threshold)) {
      autoDownloadedThresholds.add(threshold);
      downloadLabels(`${threshold}%`, true);
      showToast(`已在 ${threshold}% 自動下載標註檔`);
    }
  }
}

function buildLabelRowsForExport() {
  return reviews.map((review) => {
    const row = { comment_id: getCommentId(review) };
    for (const { key } of LABELS) {
      if (review[key] === 0 || review[key] === 1) row[key] = review[key];
    }
    if (Number.isInteger(review.rating) && review.rating >= 1 && review.rating <= 5) {
      row.rating = review.rating;
    }
    row.done = isDone(review);
    return row;
  });
}

function downloadLabels(reason = "", includeTimestamp = false, format = "json") {
  if (!reviews.length) return;

  const rows = buildLabelRowsForExport();
  const content = format === "jsonl"
    ? rows.map((row) => JSON.stringify(row)).join("\n")
    : JSON.stringify(rows, null, 2);
  const mimeType = format === "jsonl"
    ? "application/x-ndjson;charset=utf-8"
    : "application/json;charset=utf-8";
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  const now = new Date();
  const timestamp = includeTimestamp
    ? `_${now.toLocaleString("sv-SE").replace(" ", "_").replaceAll(":", "-")}-${String(now.getMilliseconds()).padStart(3, "0")}`
    : "";
  link.download = `${sourceName}_labels${timestamp}.${format}`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  hasUnsavedChanges = false;
  if (reason) console.log(`Downloaded labels at ${reason}`);
}

function parseLabelImport(text) {
  const trimmed = text.trim();
  if (!trimmed) throw new Error("標註檔為空");

  try {
    const parsed = JSON.parse(trimmed);
    return Array.isArray(parsed) ? parsed : [parsed];
  } catch {
    return trimmed.split(/\r?\n/).filter((line) => line.trim()).map((line, index) => {
      try {
        return JSON.parse(line);
      } catch {
        throw new Error(`標註檔第 ${index + 1} 行不是有效的 JSON`);
      }
    });
  }
}

function restoreLabels(rows) {
  if (!rows.length || !rows.every((row) => row && typeof row === "object" && !Array.isArray(row))) {
    throw new Error("標註檔必須包含 JSON 物件");
  }

  const reviewById = new Map(reviews.map((review) => [getCommentId(review), review]));
  const labelsById = new Map();
  for (const row of rows) {
    const id = getCommentId(row);
    if (!id) throw new Error("標註檔中有資料缺少 comment_id");
    if (labelsById.has(id)) throw new Error(`標註檔中的 comment_id 重複：${id}`);

    for (const { key } of LABELS) {
      if (row[key] !== undefined && row[key] !== 0 && row[key] !== 1) {
        throw new Error(`comment_id ${id} 的 ${key} 必須是 0 或 1`);
      }
    }
    if (row.rating !== undefined
      && (!Number.isInteger(row.rating) || row.rating < 1 || row.rating > 5)) {
      throw new Error(`comment_id ${id} 的 rating 必須是 1 至 5`);
    }
    if (row.done !== undefined && typeof row.done !== "boolean") {
      throw new Error(`comment_id ${id} 的 done 必須是 true 或 false`);
    }
    labelsById.set(id, row);
  }

  const matchedIds = [...labelsById.keys()].filter((id) => reviewById.has(id));
  if (!matchedIds.length) throw new Error("標註檔中的 comment_id 與原始資料不相符");

  for (const review of reviews) {
    for (const { key } of LABELS) delete review[key];
    delete review.rating;
    review.done = false;
  }
  for (const id of matchedIds) {
    const row = labelsById.get(id);
    const review = reviewById.get(id);
    for (const { key } of LABELS) {
      if (row[key] === 0 || row[key] === 1) review[key] = row[key];
    }
    if (row.rating !== undefined) review.rating = row.rating;
    review.done = row.done === true;
  }
  return { matched: matchedIds.length, unmatched: rows.length - matchedIds.length };
}

function showToast(message) {
  clearTimeout(toastTimer);
  elements.toast.textContent = message;
  elements.toast.classList.add("show");
  toastTimer = setTimeout(() => elements.toast.classList.remove("show"), 2200);
}

function goPrevious() {
  if (currentIndex > 0) {
    currentIndex -= 1;
    renderReview();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
}

function goNext() {
  if (currentIndex < reviews.length - 1) {
    currentIndex += 1;
    renderReview();
    window.scrollTo({ top: 0, behavior: "smooth" });
  } else {
    showToast("已是最後一則評論");
  }
}

elements.importFile.addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;

  try {
    const text = await file.text();
    const importedReviews = parseImport(text);
    if (!importedReviews.every((item) => item && typeof item === "object" && !Array.isArray(item))) {
      throw new Error("匯入資料必須由 JSON 物件組成");
    }
    if (isLabelFile(importedReviews)) {
      window.alert("匯入錯誤：這是標註檔，請使用「匯入標註檔」載入。");
      return;
    }
    const commentIds = importedReviews.map(getCommentId);
    if (commentIds.some((id) => !id)) throw new Error("原始資料必須包含 comment_id");
    if (new Set(commentIds).size !== commentIds.length) {
      throw new Error("原始資料中的 comment_id 必須唯一");
    }
    for (const review of importedReviews) {
      if (!Number.isInteger(review.rating) || review.rating < 1 || review.rating > 5) {
        review.rating = 3;
      }
      review.done = review.done === true;
    }

    reviews = importedReviews;
    sourceName = file.name.replace(/\.(jsonl?|txt)$/i, "") || "steam_reviews";
    currentIndex = firstUnfinishedIndex();
    hasUnsavedChanges = false;
    autoDownloadedThresholds = new Set();
    elements.emptyState.remove();
    elements.reviewView.hidden = false;
    elements.bottomBar.hidden = false;
    buildLabelRows();
    renderReview();
    updateProgress();
    window.scrollTo({ top: 0, behavior: "smooth" });
    showToast(`已匯入 ${reviews.length} 則評論`);
  } catch (error) {
    showToast(error.message || "匯入失敗");
  } finally {
    event.target.value = "";
  }
});

elements.importLabelsButton.addEventListener("click", () => {
  if (!reviews.length) {
    showToast("請先匯入原始資料");
    return;
  }
  elements.importLabelsFile.click();
});

elements.importLabelsFile.addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;

  try {
    if (!reviews.length) throw new Error("請先匯入原始資料");
    const rows = parseLabelImport(await file.text());
    if (rows.some((row) => row && typeof row === "object" && hasCommentBody(row))) {
      window.alert("匯入錯誤：這是原始評論資料，請使用「匯入原始資料」載入。");
      return;
    }
    const { matched, unmatched } = restoreLabels(rows);
    currentIndex = firstUnfinishedIndex();
    hasUnsavedChanges = false;
    const percent = reviews.length ? Math.round((labelledCount() / reviews.length) * 100) : 0;
    for (let threshold = 10; threshold <= percent; threshold += 10) {
      autoDownloadedThresholds.add(threshold);
    }
    renderReview();
    updateProgress();
    showToast(`已載入 ${matched} 則標註${unmatched ? `，略過 ${unmatched} 筆未匹配資料` : ""}`);
  } catch (error) {
    showToast(error.message || "載入標註檔失敗");
  } finally {
    event.target.value = "";
  }
});

window.addEventListener("beforeunload", (event) => {
  if (!hasUnsavedChanges) return;
  event.preventDefault();
  event.returnValue = "";
});

elements.exportButton.addEventListener("click", () => downloadLabels("手動匯出", false, "jsonl"));
elements.previousButton.addEventListener("click", goPrevious);
elements.nextButton.addEventListener("click", goNext);
elements.doneButton.addEventListener("click", toggleDone);
elements.ratingSlider.addEventListener("input", (event) => setRating(event.target.value));

document.addEventListener("keydown", (event) => {
  if (!reviews.length) return;
  if (event.target instanceof HTMLInputElement && event.target.type !== "range") return;
  if (event.ctrlKey || event.metaKey || event.altKey) return;

  if (/^[1-5]$/.test(event.key)) {
    event.preventDefault();
    setRating(event.key);
    return;
  }

  if (event.key.toLowerCase() === "z") goPrevious();
  if (event.key.toLowerCase() === "c") goNext();
  if (event.key.toLowerCase() === "x") toggleDone();
});
