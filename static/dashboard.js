const pipeline = document.querySelector("#pipeline");
const search = document.querySelector("#contact-search");
const cards = pipeline.querySelectorAll("[data-move-url]");
const boardError = document.querySelector("#board-error");
let draggedCard = null;
let saving = false;

if (search) {
    document.querySelector("#search-controls").hidden = false;
    search.addEventListener("input", function () {
        const query = search.value.trim().toLowerCase();
        let matches = 0;
        for (const card of cards) {
            card.hidden = !card.dataset.search.toLowerCase().includes(query);
            if (!card.hidden) {
                matches++;
            }
        }
        document.querySelector("#search-empty").hidden = matches !== 0;
    });
}

for (const card of cards) {
    card.draggable = true;
    card.addEventListener("dragstart", function (event) {
        if (event.target !== card) {
            return;
        }
        if (saving) {
            event.preventDefault();
            return;
        }
        draggedCard = card;
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", card.querySelector("h4").textContent);
    });
    card.addEventListener("dragend", function () {
        draggedCard = null;
    });
}

for (const column of pipeline.querySelectorAll("[data-stage]")) {
    column.addEventListener("dragover", function (event) {
        if (draggedCard && draggedCard.parentElement !== column) {
            event.preventDefault();
            event.dataTransfer.dropEffect = "move";
        }
    });
    column.addEventListener("drop", async function (event) {
        if (saving || !draggedCard || draggedCard.parentElement === column) {
            return;
        }
        event.preventDefault();
        saving = true;
        boardError.hidden = true;
        const form = new FormData();
        form.append("stage", column.dataset.stage);
        form.append("form_token", pipeline.querySelector("[name=form_token]").value);

        try {
            const response = await fetch(draggedCard.dataset.moveUrl, {method: "POST", body: form});
            if (!response.ok) {
                const type = response.headers.get("content-type") || "";
                if (type.includes("application/json")) {
                    const result = await response.json();
                    throw new Error(result.error);
                }
                throw new Error("The stage could not be saved. Reload the page and try again.");
            }
            // Reload so the pipeline and follow-up list use the same saved data.
            window.location.reload();
        } catch (error) {
            boardError.textContent = error instanceof TypeError
                ? "Could not reach CampusLoop. Check your connection and try again."
                : error.message;
            boardError.hidden = false;
            saving = false;
        }
    });
}
