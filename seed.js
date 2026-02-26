require("dotenv").config();
const axios = require("axios");

const { TRELLO_KEY, TRELLO_TOKEN } = process.env;

const BOARD_ID = "6980cd98dbe3f773d864d557";

const api = axios.create({
  baseURL: "https://api.trello.com/1",
  params: { key: TRELLO_KEY, token: TRELLO_TOKEN },
});

/* ---------------- UTIL ---------------- */

function normalizeListName(name) {
  return name
    .replace(/[^\w\s]/gi, "") // remove emojis/symbols
    .toLowerCase()
    .trim();
}

async function getLists() {
  const res = await api.get(`/boards/${BOARD_ID}/lists`);
  return res.data;
}

async function getCards() {
  const res = await api.get(`/boards/${BOARD_ID}/cards`);
  return res.data;
}

async function getLabels() {
  const res = await api.get(`/boards/${BOARD_ID}/labels`);
  return res.data;
}

async function moveCard(cardId, listId) {
  await api.put(`/cards/${cardId}`, { idList: listId });
}

async function archiveCard(cardId) {
  await api.put(`/cards/${cardId}`, { closed: true });
}

async function deleteList(listId) {
  await api.put(`/lists/${listId}/closed`, { value: true });
}

async function deleteLabel(labelId) {
  await api.delete(`/labels/${labelId}`);
}

async function addLabelToCard(cardId, labelId) {
  await api.post(`/cards/${cardId}/idLabels`, { value: labelId });
}

async function createLabel(name, color = "gray") {
  const res = await api.post("/labels", {
    name,
    color,
    idBoard: BOARD_ID,
  });
  return res.data;
}

/* ---------------- MAIN ---------------- */

async function run() {
  console.log("Fetching board state...");
  const lists = await getLists();
  const cards = await getCards();
  const labels = await getLabels();

  /* ---------------- REMOVE MILESTONES ---------------- */

  for (const list of lists) {
    if (list.name.toLowerCase().includes("milestone")) {
      console.log(`Archiving cards in Milestones list: ${list.name}`);

      const milestoneCards = cards.filter((c) => c.idList === list.id);

      for (const card of milestoneCards) {
        await archiveCard(card.id);
      }

      await deleteList(list.id);
      console.log("Milestones list removed.");
    }
  }

  /* ---------------- REMOVE DUPLICATE LISTS ---------------- */

  const refreshedLists = await getLists();
  const map = {};

  for (const list of refreshedLists) {
    const normalized = normalizeListName(list.name);

    if (!map[normalized]) {
      map[normalized] = list;
    } else {
      console.log(`Duplicate list detected: ${list.name}`);

      const targetList = map[normalized];

      const duplicateCards = cards.filter((c) => c.idList === list.id);

      for (const card of duplicateCards) {
        await moveCard(card.id, targetList.id);
      }

      await deleteList(list.id);
      console.log(`Removed duplicate list: ${list.name}`);
    }
  }

  /* ---------------- CLEAN EMPTY LABELS ---------------- */

  const boardLabels = await getLabels();

  for (const label of boardLabels) {
    if (!label.name || label.name.trim() === "") {
      console.log(`Deleting empty label: ${label.id}`);
      await deleteLabel(label.id);
    }
  }

  /* ---------------- ENSURE ALL CARDS HAVE LABELS ---------------- */

  let updatedLabels = await getLabels();
  let uncategorized = updatedLabels.find(
    (l) => l.name.toLowerCase() === "uncategorized",
  );

  if (!uncategorized) {
    uncategorized = await createLabel("Uncategorized", "gray");
    console.log("Created 'Uncategorized' label.");
  }

  const refreshedCards = await getCards();

  for (const card of refreshedCards) {
    if (!card.idLabels || card.idLabels.length === 0) {
      await addLabelToCard(card.id, uncategorized.id);
      console.log(`Added label to: ${card.name}`);
    }
  }

  console.log("Board repair complete.");
}

run();
