require("dotenv").config();
const axios = require("axios");

const { TRELLO_KEY, TRELLO_TOKEN } = process.env;

const BOARD_ID = "6980bdf1ce8e7c9dcd137dff";

const api = axios.create({
  baseURL: "https://api.trello.com/1",
  params: {
    key: TRELLO_KEY,
    token: TRELLO_TOKEN,
  },
});

/* ---------------- Helpers ---------------- */

async function createList(name) {
  const res = await api.post("/lists", {
    name,
    idBoard: BOARD_ID,
    pos: "top",
  });
  return res.data.id;
}

async function createLabel(name, color) {
  const res = await api.post("/labels", {
    name,
    color,
    idBoard: BOARD_ID,
  });
  return res.data.id;
}

async function createCard(listId, name, desc) {
  const res = await api.post("/cards", {
    idList: listId,
    name,
    desc,
  });
  return res.data.id;
}

async function moveCard(cardId, listId) {
  await api.put(`/cards/${cardId}`, { idList: listId });
}

async function addLabel(cardId, labelId) {
  await api.post(`/cards/${cardId}/idLabels`, {
    value: labelId,
  });
}

async function getCards() {
  const res = await api.get(`/boards/${BOARD_ID}/cards`);
  return res.data;
}

/* ---------------- Seeder ---------------- */

async function run() {
  console.log("Creating system lists...");

  const archList = await createList("🧠 Architecture / System Integrity");
  const crossList = await createList("⛓ Cross-Portal Dependencies");
  await createList("🚧 Blocked");

  console.log("Creating labels...");

  const labels = {
    domain: await createLabel("Domain Logic", "green"),
    backend: await createLabel("Backend", "blue"),
    frontend: await createLabel("Frontend", "yellow"),
    transactional: await createLabel("Transactional", "red"),
    validation: await createLabel("Validation", "orange"),
    infra: await createLabel("Infra", "black"),
    contract: await createLabel("Data Contract", "purple"),
  };

  console.log("Creating architecture cards...");

  await createCard(
    archList,
    "Cart Snapshot Persistence Model",
    "Define cart source of truth, serialization format, login merge behavior, expiration enforcement.",
  );

  await createCard(
    archList,
    "Capacity Hold & Concurrency Strategy",
    "Define seat hold model, expiration mechanism, race condition protection, transactional enforcement.",
  );

  await createCard(
    archList,
    "Registration DTO Layer",
    "Create strict public-facing data contract. No DB models passed directly to UI.",
  );

  await createCard(
    archList,
    "Payment Service Abstraction",
    "Provider-agnostic payment layer. Tokenization isolation, installment handling, idempotency.",
  );

  await createCard(
    archList,
    "Checkout Idempotency & Retry Model",
    "Prevent duplicate charges. Handle retries and webhook reconciliation.",
  );

  await createCard(
    crossList,
    "Admin → Registration Data Contract",
    "Validate Season activation produces valid public registration payload.",
  );

  console.log("Aggressively restructuring existing cards...");

  const cards = await getCards();

  for (const card of cards) {
    const name = card.name.toLowerCase();

    if (name.includes("cart")) {
      await moveCard(card.id, archList);
      await addLabel(card.id, labels.transactional);
      await addLabel(card.id, labels.domain);
    }

    if (name.includes("payment") || name.includes("checkout")) {
      await moveCard(card.id, archList);
      await addLabel(card.id, labels.transactional);
      await addLabel(card.id, labels.backend);
    }

    if (name.includes("login") || name.includes("account")) {
      await addLabel(card.id, labels.domain);
      await addLabel(card.id, labels.backend);
    }

    if (
      name.includes("form") ||
      name.includes("waiver") ||
      name.includes("onboarding")
    ) {
      await addLabel(card.id, labels.validation);
      await addLabel(card.id, labels.frontend);
    }

    if (name.includes("email") || name.includes("confirmation")) {
      await addLabel(card.id, labels.backend);
    }
  }

  console.log("Registration board aggressive seed complete.");
}

run();
