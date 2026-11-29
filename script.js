const ACTIVE_USER_KEY = "concept_note_active_user";

const currentUserBadge = document.getElementById("currentUserBadge");
const switchUserBtn = document.getElementById("switchUserBtn");
const newNoteBtn = document.getElementById("newNoteBtn");
const titleSearch = document.getElementById("titleSearch");
const clearSearchBtn = document.getElementById("clearSearchBtn");
const tagBar = document.getElementById("tagBar");
const savedTagDatalist = document.getElementById("savedTagDatalist");

const noteList = document.getElementById("noteList");
const noteCount = document.getElementById("noteCount");
const activeFilterLabel = document.getElementById("activeFilterLabel");
const emptyListMsg = document.getElementById("emptyListMsg");

const emptyViewerMsg = document.getElementById("emptyViewerMsg");
const viewerCard = document.getElementById("viewerCard");
const viewerTag = document.getElementById("viewerTag");
const viewerDate = document.getElementById("viewerDate");
const viewerTitle = document.getElementById("viewerTitle");
const viewerBody = document.getElementById("viewerBody");
const deleteViewerNoteBtn = document.getElementById("deleteViewerNoteBtn");

const noteForm = document.getElementById("noteForm");
const cancelFormBtn = document.getElementById("cancelFormBtn");
const noteTitleInput = document.getElementById("noteTitleInput");
const noteTagInput = document.getElementById("noteTagInput");
const noteContentInput = document.getElementById("noteContentInput");

let currentUser = localStorage.getItem(ACTIVE_USER_KEY) || "기본 사용자";
let notes = [];
let savedTags = [];
let activeTag = "전체";
let selectedNoteId = null;

function getStorageKey(userName) {
  return `concept_note_data_${encodeURIComponent(userName)}`;
}

function normalizeTag(rawTag) {
  return rawTag.trim().replace(/^#+/, "").trim();
}

function syncUnusedTags() {
  const usedTags = new Set(notes.map((item) => item.tag).filter(Boolean));
  savedTags = savedTags.filter((tag) => usedTags.has(tag));
  if (activeTag !== "전체" && !savedTags.includes(activeTag)) {
    activeTag = "전체";
  }
}

function loadUserData(userName) {
  currentUser = userName;
  localStorage.setItem(ACTIVE_USER_KEY, currentUser);
  currentUserBadge.textContent = `사용자: ${currentUser}`;

  const raw = localStorage.getItem(getStorageKey(currentUser));
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      notes = Array.isArray(parsed.notes) ? parsed.notes : [];
      savedTags = Array.isArray(parsed.tags) ? parsed.tags : [];
    } catch {
      notes = [];
      savedTags = [];
    }
  } else {
    notes = [];
    savedTags = [];
  }

  activeTag = "전체";
  titleSearch.value = "";
  selectedNoteId = notes.length > 0 ? notes[0].id : null;

  renderTagControls();
  renderNoteList();
  filterNotes();

  noteForm.hidden = true;
  if (selectedNoteId) {
    showViewer(selectedNoteId);
  } else {
    viewerCard.hidden = true;
    emptyViewerMsg.hidden = false;
  }
}

function saveUserData() {
  const payload = {
    notes,
    tags: savedTags
  };
  localStorage.setItem(getStorageKey(currentUser), JSON.stringify(payload));
}

function renderTagControls() {
  tagBar.innerHTML = "";

  const allBtn = document.createElement("button");
  allBtn.type = "button";
  allBtn.className = "tag-chip" + (activeTag === "전체" ? " is-active" : "");
  allBtn.dataset.tag = "전체";
  allBtn.textContent = "전체";
  allBtn.addEventListener("click", () => {
    activeTag = "전체";
    renderTagControls();
    filterNotes();
  });
  tagBar.appendChild(allBtn);

  savedTagDatalist.innerHTML = "";

  savedTags.forEach((tag) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "tag-chip" + (activeTag === tag ? " is-active" : "");
    chip.dataset.tag = tag;
    chip.textContent = `#${tag}`;
    chip.addEventListener("click", () => {
      activeTag = activeTag === tag ? "전체" : tag;
      renderTagControls();
      filterNotes();
    });
    tagBar.appendChild(chip);

    const option = document.createElement("option");
    option.value = tag;
    savedTagDatalist.appendChild(option);
  });
}

function deleteNoteById(noteId) {
  if (!noteId) return;

  const targetIndex = notes.findIndex((item) => item.id === noteId);
  if (targetIndex === -1) return;

  const targetNote = notes[targetIndex];
  const confirmed = window.confirm(`"${targetNote.title}" 노트를 삭제하시겠습니까?`);
  if (!confirmed) return;

  notes.splice(targetIndex, 1);
  syncUnusedTags();
  saveUserData();

  renderTagControls();
  renderNoteList();
  filterNotes();

  if (notes.length === 0) {
    selectedNoteId = null;
    viewerCard.hidden = true;
    emptyViewerMsg.hidden = false;
  } else if (selectedNoteId === noteId) {
    const nextNote = notes[Math.min(targetIndex, notes.length - 1)];
    showViewer(nextNote.id);
  } else {
    showViewer(selectedNoteId);
  }
}

function createNoteListItem(note) {
  const li = document.createElement("li");
  li.className = "note-item" + (note.id === selectedNoteId ? " is-selected" : "");
  li.dataset.id = note.id;
  li.dataset.title = note.title;
  li.dataset.tag = note.tag || "";

  const headDiv = document.createElement("div");
  headDiv.className = "note-item-head";

  const titleDiv = document.createElement("div");
  titleDiv.className = "note-item-title";
  titleDiv.textContent = note.title;

  const delBtn = document.createElement("button");
  delBtn.type = "button";
  delBtn.className = "item-delete-btn";
  delBtn.textContent = "삭제";
  delBtn.setAttribute("aria-label", `${note.title} 노트 삭제`);
  delBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    deleteNoteById(note.id);
  });

  headDiv.appendChild(titleDiv);
  headDiv.appendChild(delBtn);

  const previewP = document.createElement("p");
  previewP.className = "note-item-preview";
  previewP.textContent = note.content.replace(/\n+/g, " ");

  const footerDiv = document.createElement("div");
  footerDiv.className = "note-item-footer";

  const tagSpan = document.createElement("span");
  tagSpan.className = "mini-tag";
  tagSpan.textContent = note.tag ? `#${note.tag}` : "태그 없음";

  const timeEl = document.createElement("time");
  timeEl.textContent = note.date;

  footerDiv.appendChild(tagSpan);
  footerDiv.appendChild(timeEl);

  li.appendChild(headDiv);
  li.appendChild(previewP);
  li.appendChild(footerDiv);

  li.addEventListener("click", () => {
    showViewer(note.id);
  });

  return li;
}

function renderNoteList() {
  noteList.innerHTML = "";
  notes.forEach((note) => {
    noteList.appendChild(createNoteListItem(note));
  });
}

function showViewer(noteId) {
  const note = notes.find((item) => item.id === noteId);
  if (!note) return;

  selectedNoteId = note.id;
  noteForm.hidden = true;
  emptyViewerMsg.hidden = true;
  viewerCard.hidden = false;

  viewerTitle.textContent = note.title;
  viewerDate.textContent = note.date;

  if (note.tag) {
    viewerTag.hidden = false;
    viewerTag.textContent = `#${note.tag}`;
  } else {
    viewerTag.hidden = true;
    viewerTag.textContent = "";
  }

  viewerBody.innerHTML = "";
  const p = document.createElement("p");
  p.textContent = note.content;
  viewerBody.appendChild(p);

  document.querySelectorAll(".note-item").forEach((item) => {
    item.classList.toggle("is-selected", item.dataset.id === note.id);
  });
}

function openNewNoteEditor() {
  viewerCard.hidden = true;
  emptyViewerMsg.hidden = true;
  noteForm.hidden = false;
  noteForm.reset();
  noteTitleInput.focus();
}

function filterNotes() {
  const keyword = titleSearch.value.trim().toLowerCase();
  const items = noteList.querySelectorAll(".note-item");
  let visibleCount = 0;

  items.forEach((item) => {
    const title = item.dataset.title.toLowerCase();
    const tag = item.dataset.tag;

    const matchTag = activeTag === "전체" || tag === activeTag;
    const matchTitle = keyword === "" || title.includes(keyword);
    const isVisible = matchTag && matchTitle;

    item.hidden = !isVisible;
    if (isVisible) {
      visibleCount += 1;
    }
  });

  noteCount.textContent = `노트 ${visibleCount}개`;
  activeFilterLabel.textContent =
    activeTag === "전체" ? "필터: 전체" : `필터: #${activeTag}`;

  if (notes.length === 0) {
    emptyListMsg.hidden = false;
    emptyListMsg.innerHTML =
      "아직 작성한 노트가 없습니다. 상단의 <strong>+ 새 노트</strong>를 눌러 첫 노트를 적어 보세요.";
  } else if (visibleCount === 0) {
    emptyListMsg.hidden = false;
    emptyListMsg.textContent = "조건에 맞는 제목이나 태그의 노트가 없습니다.";
  } else {
    emptyListMsg.hidden = true;
  }
}

deleteViewerNoteBtn.addEventListener("click", () => {
  deleteNoteById(selectedNoteId);
});

switchUserBtn.addEventListener("click", () => {
  const inputName = window.prompt(
    "사용할 사용자 이름(또는 닉네임)을 입력하세요.\n다른 이름을 입력하면 그 사람의 노트 공간이 열립니다.",
    currentUser
  );
  if (inputName === null) return;
  const trimmed = inputName.trim();
  if (!trimmed) return;
  loadUserData(trimmed);
});

newNoteBtn.addEventListener("click", openNewNoteEditor);

cancelFormBtn.addEventListener("click", () => {
  noteForm.reset();
  noteForm.hidden = true;
  if (selectedNoteId && notes.some((item) => item.id === selectedNoteId)) {
    viewerCard.hidden = false;
  } else {
    emptyViewerMsg.hidden = false;
  }
});

noteForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const title = noteTitleInput.value.trim();
  const tag = normalizeTag(noteTagInput.value);
  const content = noteContentInput.value.trim();
  if (!title || !content) return;

  const newNote = {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    title,
    tag,
    content,
    date: new Date().toLocaleDateString("ko-KR", {
      month: "long",
      day: "numeric"
    })
  };

  notes.unshift(newNote);
  selectedNoteId = newNote.id;

  if (tag && !savedTags.includes(tag)) {
    savedTags.push(tag);
    renderTagControls();
  }

  saveUserData();
  noteForm.reset();
  renderNoteList();
  filterNotes();
  showViewer(newNote.id);
});

titleSearch.addEventListener("input", filterNotes);

clearSearchBtn.addEventListener("click", () => {
  titleSearch.value = "";
  filterNotes();
  titleSearch.focus();
});

loadUserData(currentUser);