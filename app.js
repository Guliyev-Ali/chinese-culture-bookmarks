(() => {
  "use strict";

  const sections = Array.isArray(window.REVIEW_SECTIONS) ? window.REVIEW_SECTIONS : [];

  const filtersEl = document.getElementById("filters");
  const cardsEl = document.getElementById("cards");
  const emptyEl = document.getElementById("empty-state");
  const countEl = document.getElementById("visible-count");
  const cardsWordEl = document.getElementById("cards-word");
  const resetBtn = document.getElementById("reset-flips");
  const shuffleBtn = document.getElementById("shuffle-cards");
  const liveStatusEl = document.getElementById("live-status");
  const selectAllBtn = document.getElementById("select-all");
  const clearAllBtn = document.getElementById("clear-all");
  const emptySelectAllBtn = document.getElementById("empty-select-all");

  const selected = new Set(sections.map((section) => section.id));
  const flipped = new Set();
  const cardData = new Map();
  const allCardIds = [];
  let shuffledIds = null;

  // Assign a stable id to every card, without displaying numbers in the UI.
  sections.forEach((section) => {
    section.items.forEach((item, index) => {
      const id = `${section.id}-${index}`;
      item._cardId = id;
      cardData.set(id, item);
      allCardIds.push(id);
    });
  });

  function pluralCards(n) {
    return n === 1 ? "card" : "cards";
  }

  function makeFilterOption(section) {
    const label = document.createElement("label");
    label.className = "filter-option is-active";

    const input = document.createElement("input");
    input.type = "checkbox";
    input.className = "filter-check";
    input.checked = true;
    input.dataset.sectionId = section.id;
    input.setAttribute("aria-label", `${section.eyebrow}: ${section.title}`);

    const text = document.createElement("span");
    text.className = "filter-text";

    const eyebrow = document.createElement("span");
    eyebrow.className = "filter-eyebrow";
    eyebrow.textContent = section.eyebrow;

    const name = document.createElement("span");
    name.className = "filter-name";
    name.textContent = section.title;

    text.append(eyebrow, name);

    const count = document.createElement("span");
    count.className = "filter-count";
    count.textContent = String(section.items.length);
    count.setAttribute("aria-hidden", "true");

    label.append(input, text, count);

    input.addEventListener("change", () => {
      if (input.checked) {
        selected.add(section.id);
      } else {
        selected.delete(section.id);
        section.items.forEach((item) => flipped.delete(item._cardId));
      }
      label.classList.toggle("is-active", input.checked);
      updateControls();
      renderCards();
    });

    return label;
  }

  function createCard(item) {
    const id = item._cardId;
    const isFlipped = flipped.has(id);

    const slot = document.createElement("div");
    slot.className = "card-slot";
    slot.setAttribute("role", "listitem");

    const button = document.createElement("button");
    button.type = "button";
    button.className = "flashcard" + (isFlipped ? " is-flipped" : "");
    button.dataset.cardId = id;
    button.setAttribute("aria-pressed", String(isFlipped));

    const inner = document.createElement("span");
    inner.className = "card-inner";

    // Front: question
    const front = document.createElement("span");
    front.className = "card-face card-front";
    front.setAttribute("aria-hidden", String(isFlipped));

    const frontTag = document.createElement("span");
    frontTag.className = "card-tag";
    frontTag.textContent = "Question";

    const frontText = document.createElement("span");
    frontText.className = "card-text";
    frontText.lang = "en";
    frontText.textContent = item.question;

    const frontHint = document.createElement("span");
    frontHint.className = "card-hint";
    frontHint.innerHTML = '<span class="flip-icon" aria-hidden="true">↻</span>Click to reveal answer';

    front.append(frontTag, frontText, frontHint);

    // Back: answer
    const back = document.createElement("span");
    back.className = "card-face card-back";
    back.setAttribute("aria-hidden", String(!isFlipped));

    const backTag = document.createElement("span");
    backTag.className = "card-tag";
    backTag.textContent = "Answer";

    const backText = document.createElement("span");
    backText.className = "card-text";
    backText.lang = "en";
    backText.textContent = item.answer;

    const backHint = document.createElement("span");
    backHint.className = "card-hint";
    backHint.innerHTML = '<span class="flip-icon" aria-hidden="true">↺</span>Click to return to the question';

    back.append(backTag, backText, backHint);

    inner.append(front, back);
    button.append(inner);
    slot.append(button);

    updateCardAccessibility(button, item, isFlipped);

    return slot;
  }

  function updateCardAccessibility(button, item, isFlipped) {
    const front = button.querySelector(".card-front");
    const back = button.querySelector(".card-back");
    front.setAttribute("aria-hidden", String(isFlipped));
    back.setAttribute("aria-hidden", String(!isFlipped));
    button.setAttribute("aria-pressed", String(isFlipped));
    button.setAttribute(
      "aria-label",
      isFlipped
        ? `Answer: ${item.answer} Click to return to the question.`
        : `Question: ${item.question} Click to reveal the answer.`
    );
  }

  function toggleCard(button) {
    const id = button.dataset.cardId;
    const item = cardData.get(id);
    if (!item) return;

    let isFlipped;
    if (flipped.has(id)) {
      flipped.delete(id);
      isFlipped = false;
    } else {
      flipped.add(id);
      isFlipped = true;
    }

    button.classList.toggle("is-flipped", isFlipped);
    updateCardAccessibility(button, item, isFlipped);
    updateControls();
  }

  function getVisibleItems() {
    const items = [];
    sections.forEach((section) => {
      if (selected.has(section.id)) items.push(...section.items);
    });
    return items;
  }

  function getVisibleOrder() {
    const items = getVisibleItems();
    if (!shuffledIds) return items.map((item) => item._cardId);
    const rank = new Map(shuffledIds.map((id, index) => [id, index]));
    return items
      .map((item) => item._cardId)
      .sort((a, b) => rank.get(a) - rank.get(b));
  }

  function shuffleCards() {
    if (getVisibleItems().length < 2) return;

    const currentVisibleOrder = getVisibleOrder();
    shuffledIds = allCardIds.slice();

    // Fisher-Yates shuffle
    for (let i = shuffledIds.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffledIds[i], shuffledIds[j]] = [shuffledIds[j], shuffledIds[i]];
    }

    // Make sure the visible order actually changes.
    const newVisibleOrder = getVisibleOrder();
    if (newVisibleOrder.every((id, index) => id === currentVisibleOrder[index])) {
      const firstId = currentVisibleOrder[0];
      const lastId = currentVisibleOrder[currentVisibleOrder.length - 1];
      const firstPos = shuffledIds.indexOf(firstId);
      const lastPos = shuffledIds.indexOf(lastId);
      [shuffledIds[firstPos], shuffledIds[lastPos]] = [shuffledIds[lastPos], shuffledIds[firstPos]];
    }

    renderCards();
    liveStatusEl.textContent = "Cards shuffled.";
  }

  function renderCards() {
    const fragment = document.createDocumentFragment();
    const visibleItems = getVisibleItems();

    if (shuffledIds) {
      const rank = new Map(shuffledIds.map((id, index) => [id, index]));
      visibleItems.sort((a, b) => rank.get(a._cardId) - rank.get(b._cardId));
    }

    visibleItems.forEach((item) => {
      fragment.append(createCard(item));
    });

    const visibleTotal = visibleItems.length;
    cardsEl.replaceChildren(fragment);

    const hasCards = visibleTotal > 0;
    cardsEl.hidden = !hasCards;
    emptyEl.hidden = hasCards;

    countEl.textContent = String(visibleTotal);
    cardsWordEl.textContent = pluralCards(visibleTotal);
    shuffleBtn.disabled = visibleTotal < 2;
  }

  function updateControls() {
    const allSelected = sections.length > 0 && sections.every((s) => selected.has(s.id));
    const noneSelected = selected.size === 0;

    selectAllBtn.disabled = allSelected;
    clearAllBtn.disabled = noneSelected;
    resetBtn.disabled = flipped.size === 0;
    shuffleBtn.disabled = getVisibleItems().length < 2;

    document.querySelectorAll(".filter-check").forEach((checkbox) => {
      const sectionId = checkbox.dataset.sectionId;
      checkbox.checked = selected.has(sectionId);
      const label = checkbox.closest(".filter-option");
      if (label) label.classList.toggle("is-active", checkbox.checked);
    });
  }

  function selectAll() {
    sections.forEach((section) => {
      selected.add(section.id);
      section.items.forEach((item) => flipped.delete(item._cardId));
    });
    updateControls();
    renderCards();
  }

  function clearAll() {
    selected.clear();
    flipped.clear();
    shuffledIds = null;
    updateControls();
    renderCards();
  }

  function resetFlips() {
    flipped.clear();
    cardsEl.querySelectorAll(".flashcard.is-flipped").forEach((button) => {
      const item = cardData.get(button.dataset.cardId);
      if (!item) return;
      button.classList.remove("is-flipped");
      updateCardAccessibility(button, item, false);
    });
    updateControls();
  }

  // Build the menu.
  const filterFragment = document.createDocumentFragment();
  sections.forEach((section) => filterFragment.append(makeFilterOption(section)));
  filtersEl.append(filterFragment);

  // Events.
  cardsEl.addEventListener("click", (event) => {
    const button = event.target.closest(".flashcard");
    if (button) toggleCard(button);
  });

  resetBtn.addEventListener("click", resetFlips);
  shuffleBtn.addEventListener("click", shuffleCards);
  selectAllBtn.addEventListener("click", selectAll);
  clearAllBtn.addEventListener("click", clearAll);
  emptySelectAllBtn.addEventListener("click", selectAll);

  // Initial state.
  updateControls();
  renderCards();
})();
