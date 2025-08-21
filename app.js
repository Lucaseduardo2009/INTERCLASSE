//
// Interclasse - Lógica do torneio com chaveamento para Futsal e Vôlei
//
// Este arquivo cria duas instâncias de torneio independentes (futsal e vôlei),
// gera o chaveamento das oitavas automaticamente a partir de 16 turmas,
// permite inserir resultados por partida e atualiza automaticamente as próximas fases,
// incluindo a disputa de 3º lugar (entre os perdedores das semifinais).
//

(function () {
  "use strict";

  /**
   * Nomes padrão (exemplo) para preencher as 16 turmas.
   * O usuário pode editar livremente antes de gerar o chaveamento.
   */
  const DEFAULT_TEAMS = [
    "Turma 6 anos A",
    "Turma 6 anos B",
    "Turma 6 anos C",
    "Turma 6 anos D",
    "Turma 5 anos A",
    "Turma 5 anos B",
    "Turma 5 anos C",
    "Turma 5 anos D",
    "Turma 4 anos A",
    "Turma 4 anos B",
    "Turma 4 anos C",
    "Turma 4 anos D",
    "Turma 3 anos A",
    "Turma 3 anos B",
    "Turma 3 anos C",
    "Turma 3 anos D",
  ];

  /**
   * Títulos de cada fase
   */
  const ROUND_TITLES = [
    "Oitavas de final",
    "Quartas de final",
    "Semifinais",
    "Final",
  ];

  /**
   * Estrutura do torneio em termos de quantidade de partidas por fase.
   * 0: oitavas (8), 1: quartas (4), 2: semis (2), 3: final (1)
   */
  const MATCHES_PER_ROUND = [8, 4, 2, 1];

  /**
   * Inicializa a página ao carregar, montando os inputs de equipes e configurando botões.
   */
  document.addEventListener("DOMContentLoaded", () => {
    setupModality("futsal");
    setupModality("volei");
    console.info("[Interclasse] Página pronta. Edite as turmas e gere o chaveamento.");

    // Tabs de modalidade
    const tabFutsal = document.getElementById("tab-futsal");
    const tabVolei = document.getElementById("tab-volei");
    const printBtn = document.getElementById("print-bracket-sumula");
    const sectionFutsal = document.getElementById("futsal");
    const sectionVolei = document.getElementById("volei");

    function activateTab(target) {
      const isFutsal = target === "futsal";
      tabFutsal?.setAttribute("aria-pressed", String(isFutsal));
      tabVolei?.setAttribute("aria-pressed", String(!isFutsal));
      if (sectionFutsal) sectionFutsal.style.display = isFutsal ? "block" : "none";
      if (sectionVolei) sectionVolei.style.display = isFutsal ? "none" : "block";
    }

    tabFutsal?.addEventListener("click", () => activateTab("futsal"));
    tabVolei?.addEventListener("click", () => activateTab("volei"));
    printBtn?.addEventListener("click", () => window.print());
    // Estado inicial: Futsal visível
    activateTab("futsal");
  });

  /**
   * Prepara uma modalidade (futsal/volei): cria os 16 inputs de equipe,
   * preenche com os nomes padrão e vincula as ações dos botões.
   */
  function setupModality(modalityId) {
    const teamList = document.querySelector(`.team-list[data-modality="${modalityId}"]`);
    if (!teamList) return;

    // Cria 16 inputs e rótulos
    teamList.innerHTML = "";
    for (let i = 0; i < 16; i++) {
      const item = document.createElement("div");
      item.className = "team-item";

      const label = document.createElement("label");
      label.textContent = `Equipe ${i + 1}`;
      label.setAttribute("for", `${modalityId}-team-${i}`);

      const input = document.createElement("input");
      input.type = "text";
      input.id = `${modalityId}-team-${i}`;
      input.name = `${modalityId}-team-${i}`;
      input.placeholder = "Nome da turma";
      input.value = DEFAULT_TEAMS[i] || ""; // Exemplo de dados preenchidos

      // Botão e painel de jogadores (máx. 8)
      const playersBtn = document.createElement("button");
      playersBtn.type = "button";
      playersBtn.className = "btn";
      playersBtn.textContent = "Jogadores";

      const playersPanel = document.createElement("div");
      playersPanel.className = "players-panel";
      playersPanel.style.display = "none";

      const playersList = document.createElement("div");
      playersList.className = "players-list";

      const playersInfo = document.createElement("div");
      playersInfo.className = "players-info muted";

      const addPlayerBtn = document.createElement("button");
      addPlayerBtn.type = "button";
      addPlayerBtn.className = "btn";
      addPlayerBtn.textContent = "Adicionar jogadores";

      playersBtn.addEventListener("click", () => {
        const willShow = playersPanel.style.display === "none";
        playersPanel.style.display = willShow ? "block" : "none";
        if (willShow) {
          const current = readPlayers(modalityId, i);
          if (current.length === 0) {
            current.push("");
            savePlayers(modalityId, i, current);
            renderPlayersList(modalityId, i, playersList, playersInfo, addPlayerBtn, { focusLast: true });
          }
        }
      });

      addPlayerBtn.addEventListener("click", () => {
        const list = readPlayers(modalityId, i);
        if (list.length >= 8) return;
        list.push("");
        savePlayers(modalityId, i, list);
        renderPlayersList(modalityId, i, playersList, playersInfo, addPlayerBtn, { focusLast: true });
      });

      playersPanel.appendChild(playersList);
      playersPanel.appendChild(playersInfo);
      playersPanel.appendChild(addPlayerBtn);

      // Render inicial do painel
      renderPlayersList(modalityId, i, playersList, playersInfo, addPlayerBtn);

      item.appendChild(label);
      item.appendChild(input);
      item.appendChild(playersBtn);
      item.appendChild(playersPanel);
      teamList.appendChild(item);
    }

    // Botões
    const generateBtn = document.querySelector(`button[data-action="generate"][data-modality="${modalityId}"]`);
    const clearScoresBtn = document.querySelector(`button[data-action="clear-scores"][data-modality="${modalityId}"]`);
    const drawBtn = document.querySelector(`button[data-action="draw"][data-modality="${modalityId}"]`);
    const bracket = document.getElementById(`${modalityId}-bracket`);
    const feedback = document.getElementById(`${modalityId}-feedback`);

    generateBtn?.addEventListener("click", () => {
      try {
        const teams = collectTeams(modalityId);
        const error = validateTeams(teams);
        if (error) {
          feedback.textContent = error;
          console.warn(`[${modalityId}] Validação falhou:`, error);
          return;
        }

        feedback.textContent = "";
        buildBracket(modalityId, teams);
        clearScoresBtn.disabled = false;
        console.info(`[${modalityId}] Chaveamento gerado com sucesso.`);
      } catch (e) {
        console.error(`[${modalityId}] Erro ao gerar chaveamento:`, e);
        feedback.textContent = "Erro ao gerar o chaveamento. Verifique os dados.";
      }
    });

    clearScoresBtn?.addEventListener("click", () => {
      try {
        clearAllScores(modalityId);
        console.info(`[${modalityId}] Resultados limpos.`);
      } catch (e) {
        console.error(`[${modalityId}] Erro ao limpar resultados:`, e);
      }
    });

    drawBtn?.addEventListener("click", () => {
      try {
        const teams = collectTeams(modalityId);
        const error = validateTeams(teams);
        if (error) {
          feedback.textContent = error;
          console.warn(`[${modalityId}] Validação falhou:`, error);
          return;
        }
        const shuffled = shuffleArray([...teams]);
        // Aplica a ordem sorteada nos inputs
        for (let i = 0; i < 16; i++) {
          const input = document.getElementById(`${modalityId}-team-${i}`);
          if (input) input.value = shuffled[i];
        }
        buildBracket(modalityId, shuffled);
        clearScoresBtn.disabled = false;
        feedback.textContent = "Sorteio realizado e oitavas geradas.";
        console.info(`[${modalityId}] Sorteio automático concluído.`);
        setTimeout(() => (feedback.textContent = ""), 2500);
      } catch (e) {
        console.error(`[${modalityId}] Erro no sorteio:`, e);
        feedback.textContent = "Erro no sorteio. Tente novamente.";
      }
    });
  }

  /**
   * Lê os 16 nomes das equipes de uma modalidade.
   */
  function collectTeams(modalityId) {
    const result = [];
    for (let i = 0; i < 16; i++) {
      const input = document.getElementById(`${modalityId}-team-${i}`);
      result.push((input?.value || "").trim());
    }
    return result;
  }

  /**
   * Valida as equipes: 16 nomes não vazios e sem duplicação.
   */
  function validateTeams(teams) {
    if (teams.length !== 16) return "Devem existir exatamente 16 equipes.";
    const empties = teams.filter((t) => !t);
    if (empties.length > 0) return "Preencha todos os nomes das equipes.";
    const set = new Set(teams.map((t) => t.toLowerCase()));
    if (set.size !== teams.length) return "Os nomes das equipes não podem se repetir.";
    return "";
  }

  /**
   * Cria a estrutura do bracket no DOM e configura ouvintes de eventos para recalcular os vencedores.
   */
  function buildBracket(modalityId, teams) {
    const bracket = document.getElementById(`${modalityId}-bracket`);
    if (!bracket) return;
    bracket.innerHTML = "";

    // Cria as colunas das 4 fases principais
    for (let roundIndex = 0; roundIndex < MATCHES_PER_ROUND.length; roundIndex++) {
      const roundEl = document.createElement("div");
      roundEl.className = "round";
      roundEl.dataset.round = String(roundIndex);

      const title = document.createElement("h4");
      title.textContent = ROUND_TITLES[roundIndex];
      roundEl.appendChild(title);

      const numMatches = MATCHES_PER_ROUND[roundIndex];
      for (let matchIndex = 0; matchIndex < numMatches; matchIndex++) {
        const matchEl = createMatchElement(modalityId, roundIndex, matchIndex);
        roundEl.appendChild(matchEl);
      }

      bracket.appendChild(roundEl);
    }

    // Cria a coluna da disputa de 3º lugar
    const thirdRound = document.createElement("div");
    thirdRound.className = "round";
    thirdRound.dataset.round = "third";
    const thirdTitle = document.createElement("h4");
    thirdTitle.textContent = "3º lugar";
    thirdRound.appendChild(thirdTitle);
    const thirdMatch = createMatchElement(modalityId, "third", 0);
    thirdRound.appendChild(thirdMatch);
    bracket.appendChild(thirdRound);

    // Define participantes iniciais das oitavas: pares 0-1, 2-3, ..., 14-15
    const initialPairs = [];
    for (let i = 0; i < 16; i += 2) {
      initialPairs.push([teams[i], teams[i + 1]]);
    }
    // Preenche os nomes nas oitavas
    initialPairs.forEach(([a, b], idx) => {
      setMatchTeams(modalityId, 0, idx, a, b);
    });

    // Ouvintes para qualquer alteração nos placares: recalcula tudo
    bracket.querySelectorAll("input.score").forEach((input) => {
      input.addEventListener("input", () => recompute(modalityId));
      input.addEventListener("change", () => recompute(modalityId));
    });

    // Primeiro cálculo para sincronizar UI
    recompute(modalityId);
  }

  /**
   * Cria o elemento visual de uma partida com 2 linhas (time A e time B) e inputs de placar.
   * Também inclui área de mensagens para avisos (ex: empates não permitidos).
   */
  function createMatchElement(modalityId, roundIndex, matchIndex) {
    const matchEl = document.createElement("div");
    matchEl.className = "match";
    matchEl.dataset.modality = modalityId;
    matchEl.dataset.round = String(roundIndex);
    matchEl.dataset.match = String(matchIndex);

    const rowA = document.createElement("div");
    rowA.className = "row";
    const nameA = document.createElement("div");
    nameA.className = "team-name";
    nameA.textContent = "—";
    const scoreA = document.createElement("input");
    scoreA.type = "number";
    scoreA.min = "0";
    scoreA.placeholder = "0";
    scoreA.className = "score";
    scoreA.inputMode = "numeric";
    scoreA.dataset.side = "A";
    rowA.appendChild(nameA);
    rowA.appendChild(scoreA);

    const rowB = document.createElement("div");
    rowB.className = "row";
    const nameB = document.createElement("div");
    nameB.className = "team-name";
    nameB.textContent = "—";
    const scoreB = document.createElement("input");
    scoreB.type = "number";
    scoreB.min = "0";
    scoreB.placeholder = "0";
    scoreB.className = "score";
    scoreB.inputMode = "numeric";
    scoreB.dataset.side = "B";
    rowB.appendChild(nameB);
    rowB.appendChild(scoreB);

    const msg = document.createElement("div");
    msg.className = "match-msg";

    const actions = document.createElement("div");
    actions.className = "match-actions";
    const sumulaBtn = document.createElement("button");
    sumulaBtn.className = "btn";
    sumulaBtn.type = "button";
    sumulaBtn.textContent = "Súmula";
    sumulaBtn.addEventListener("click", () => fillSumulaFromMatch(modalityId, roundIndex, matchIndex));
    actions.appendChild(sumulaBtn);

    matchEl.appendChild(rowA);
    matchEl.appendChild(rowB);
    matchEl.appendChild(msg);
    matchEl.appendChild(actions);

    return matchEl;
  }

  /**
   * Define os nomes dos times em um match específico.
   */
  function setMatchTeams(modalityId, roundIndex, matchIndex, teamA, teamB) {
    const selector = `.match[data-modality="${modalityId}"][data-round="${roundIndex}"][data-match="${matchIndex}"]`;
    const matchEl = document.querySelector(selector);
    if (!matchEl) return;
    const [rowA, rowB] = matchEl.querySelectorAll(".row");
    const nameA = rowA?.querySelector(".team-name");
    const nameB = rowB?.querySelector(".team-name");
    if (nameA) nameA.textContent = teamA || "—";
    if (nameB) nameB.textContent = teamB || "—";
  }

  /**
   * Retorna objeto com dados de uma partida: nomes e placares numéricos (ou null se vazio).
   */
  function readMatch(modalityId, roundIndex, matchIndex) {
    const selector = `.match[data-modality="${modalityId}"][data-round="${roundIndex}"][data-match="${matchIndex}"]`;
    const matchEl = document.querySelector(selector);
    if (!matchEl) return null;
    const rows = matchEl.querySelectorAll(".row");
    const nameA = rows[0]?.querySelector(".team-name")?.textContent || "";
    const nameB = rows[1]?.querySelector(".team-name")?.textContent || "";
    const scoreAInput = rows[0]?.querySelector("input.score");
    const scoreBInput = rows[1]?.querySelector("input.score");
    const scoreA = parseScore(scoreAInput?.value);
    const scoreB = parseScore(scoreBInput?.value);
    return { nameA, nameB, scoreA, scoreB, matchEl };
  }

  function parseScore(val) {
    if (val === undefined || val === null || val === "") return null;
    const n = Number(val);
    return Number.isFinite(n) && n >= 0 ? n : null;
  }

  /**
   * Recalcula todo o chaveamento de uma modalidade a partir das oitavas,
   * definindo vencedores e perdedores para alimentar as fases seguintes
   * e a disputa de 3º lugar.
   */
  function recompute(modalityId) {
    // Limpa destaques/mensagens anteriores
    const allMatches = document.querySelectorAll(`.match[data-modality="${modalityId}"]`);
    allMatches.forEach((m) => {
      m.querySelectorAll(".row").forEach((row) => row.classList.remove("winner"));
      const msg = m.querySelector(".match-msg");
      if (msg) msg.textContent = "";
      m.classList.remove("error");
    });

    // 1) Ler oitavas (round 0)
    const r0 = [];
    for (let i = 0; i < MATCHES_PER_ROUND[0]; i++) {
      r0.push(readMatch(modalityId, 0, i));
    }

    // 2) Quartas (round 1) recebem vencedores de r0: (0 vs 1), (2 vs 3), (4 vs 5), (6 vs 7)
    const r1 = [{}, {}, {}, {}];
    for (let i = 0; i < 4; i++) {
      const a = r0[i * 2];
      const b = r0[i * 2 + 1];
      const winnerA = getWinner(a, modalityId, 0, i * 2);
      const winnerB = getWinner(b, modalityId, 0, i * 2 + 1);
      setMatchTeams(modalityId, 1, i, winnerA?.name || "", winnerB?.name || "");
      r1[i] = readMatch(modalityId, 1, i);
    }

    // 3) Semis (round 2) recebem vencedores de r1: (0 vs 1), (2 vs 3)
    const r2 = [{}, {}];
    for (let i = 0; i < 2; i++) {
      const a = r1[i * 2];
      const b = r1[i * 2 + 1];
      const winnerA = getWinner(a, modalityId, 1, i * 2);
      const winnerB = getWinner(b, modalityId, 1, i * 2 + 1);
      setMatchTeams(modalityId, 2, i, winnerA?.name || "", winnerB?.name || "");
      r2[i] = readMatch(modalityId, 2, i);
    }

    // 4) Final (round 3) recebe vencedores de r2: (0 vs 1)
    const rf = {};
    const wS0 = getWinner(r2[0], modalityId, 2, 0);
    const wS1 = getWinner(r2[1], modalityId, 2, 1);
    setMatchTeams(modalityId, 3, 0, wS0?.name || "", wS1?.name || "");
    const finalMatch = readMatch(modalityId, 3, 0);

    // 5) 3º lugar recebe perdedores das semis
    const lS0 = getLoser(r2[0], modalityId, 2, 0);
    const lS1 = getLoser(r2[1], modalityId, 2, 1);
    setMatchTeams(modalityId, "third", 0, lS0?.name || "", lS1?.name || "");
    const thirdMatch = readMatch(modalityId, "third", 0);

    // Atualiza pódio
    const champion = getWinner(finalMatch, modalityId, 3, 0)?.name || "—";
    const vice = getLoser(finalMatch, modalityId, 3, 0)?.name || "—";
    const terceiro = getWinner(thirdMatch, modalityId, "third", 0)?.name || "—";
    setPodium(modalityId, champion, vice, terceiro);

    // Ranking completo
    updateRanking(modalityId);
  }

  /**
   * Define campeão, vice e terceiro na UI.
   */
  function setPodium(modalityId, champion, vice, terceiro) {
    const c = document.getElementById(`${modalityId}-campeao`);
    const v = document.getElementById(`${modalityId}-vice`);
    const t = document.getElementById(`${modalityId}-terceiro`);
    if (c) c.textContent = champion || "—";
    if (v) v.textContent = vice || "—";
    if (t) t.textContent = terceiro || "—";
  }

  // ====== Súmula ======
  function fillSumulaFromMatch(modalityId, roundIndex, matchIndex) {
    const faseMap = {
      0: "Oitavas de final",
      1: "Quartas de final",
      2: "Semifinais",
      3: "Final",
      "third": "3º lugar",
    };

    const match = readMatch(modalityId, roundIndex, matchIndex);
    if (!match) return;

    const modalInput = document.getElementById("sumula-modalidade");
    const faseInput = document.getElementById("sumula-fase");
    const partidaInput = document.getElementById("sumula-partida");
    const equipeAInput = document.getElementById("sumula-equipe-a");
    const equipeBInput = document.getElementById("sumula-equipe-b");
    const placarAInput = document.getElementById("sumula-placar-a");
    const placarBInput = document.getElementById("sumula-placar-b");

    if (modalInput) modalInput.value = capitalize(modalityId);
    if (faseInput) faseInput.value = faseMap[roundIndex];
    if (partidaInput) partidaInput.value = `${String(faseMap[roundIndex] || "")} • Jogo ${Number(matchIndex) + 1}`.trim();
    if (equipeAInput) equipeAInput.value = match.nameA || "";
    if (equipeBInput) equipeBInput.value = match.nameB || "";
    if (placarAInput) placarAInput.value = match.scoreA ?? "";
    if (placarBInput) placarBInput.value = match.scoreB ?? "";

    const feedback = document.getElementById("sumula-feedback");
    if (feedback) {
      feedback.textContent = "Súmula preenchida a partir do chaveamento.";
      setTimeout(() => (feedback.textContent = ""), 2500);
    }

    // Foca na seção da súmula
    const section = document.getElementById("sumula");
    section?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function capitalize(str) {
    return String(str || "").charAt(0).toUpperCase() + String(str || "").slice(1);
  }

  // Botões gerais da súmula
  document.addEventListener("DOMContentLoaded", () => {
    const clearBtn = document.getElementById("sumula-clear");
    const printBtn = document.getElementById("sumula-print");
    clearBtn?.addEventListener("click", clearSumula);
    printBtn?.addEventListener("click", () => window.print());
  });

  function clearSumula() {
    [
      "sumula-modalidade",
      "sumula-fase",
      "sumula-partida",
      "sumula-datahora",
      "sumula-local",
      "sumula-equipe-a",
      "sumula-equipe-b",
      "sumula-placar-a",
      "sumula-placar-b",
      "sumula-arbitros",
      "sumula-obs",
    ].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      if (el.tagName === "TEXTAREA") el.value = "";
      else el.value = "";
    });
  }

  /**
   * Determina o vencedor de um match (se possível) e destaca visualmente.
   * - Empates: exibe aviso e não retorna vencedor.
   * - Falta de dados: não retorna vencedor.
   */
  function getWinner(match, modalityId, roundIndex, matchIndex) {
    if (!match) return null;
    const { nameA, nameB, scoreA, scoreB, matchEl } = match;
    if (!nameA || !nameB) return null;

    const [rowA, rowB] = matchEl.querySelectorAll(".row");
    const msg = matchEl.querySelector(".match-msg");

    if (scoreA === null || scoreB === null) {
      if (msg) msg.textContent = "";
      return null;
    }
    if (scoreA === scoreB) {
      // Empate não permitido em mata-mata
      if (msg) msg.textContent = "Empate não permitido. Ajuste os placares.";
      matchEl.classList.add("error");
      return null;
    }

    if (scoreA > scoreB) {
      rowA?.classList.add("winner");
      return { name: nameA, score: scoreA };
    } else {
      rowB?.classList.add("winner");
      return { name: nameB, score: scoreB };
    }
  }

  /**
   * Determina o perdedor de um match (se possível).
   */
  function getLoser(match, modalityId, roundIndex, matchIndex) {
    if (!match) return null;
    const { nameA, nameB, scoreA, scoreB } = match;
    if (!nameA || !nameB) return null;
    if (scoreA === null || scoreB === null) return null;
    if (scoreA === scoreB) return null; // Empate => indefinido
    return scoreA > scoreB ? { name: nameB, score: scoreB } : { name: nameA, score: scoreA };
  }

  /**
   * Limpa todos os inputs de placar de uma modalidade, mantendo os nomes dos times.
   */
  function clearAllScores(modalityId) {
    const container = document.getElementById(`${modalityId}-bracket`);
    if (!container) return;
    container.querySelectorAll("input.score").forEach((inp) => (inp.value = ""));
    recompute(modalityId);
  }

  // ====== Jogadores por equipe (persistência por modalidade/slot) ======
  function playersStorageKey(modalityId, slotIndex) {
    return `interclasse.players.${modalityId}.${slotIndex}`;
  }

  function readPlayers(modalityId, slotIndex) {
    try {
      const raw = localStorage.getItem(playersStorageKey(modalityId, slotIndex));
      const arr = raw ? JSON.parse(raw) : [];
      if (Array.isArray(arr)) return arr.slice(0, 8);
      return [];
    } catch (_) {
      return [];
    }
  }

  function savePlayers(modalityId, slotIndex, list) {
    try {
      const sanitized = (Array.isArray(list) ? list : [])
        .map((s) => String(s ?? ""))
        .slice(0, 8);
      localStorage.setItem(playersStorageKey(modalityId, slotIndex), JSON.stringify(sanitized));
    } catch (_) {}
  }

  function renderPlayersList(modalityId, slotIndex, listEl, infoEl, addBtn, options) {
    const list = readPlayers(modalityId, slotIndex);
    listEl.innerHTML = "";
    list.forEach((name, idx) => {
      const row = document.createElement("div");
      row.className = "players-row";
      const input = document.createElement("input");
      input.type = "text";
      input.placeholder = `Jogador ${idx + 1}`;
      input.value = name;
      input.addEventListener("input", () => {
        const value = input.value;
        const current = readPlayers(modalityId, slotIndex);
        current[idx] = value;
        savePlayers(modalityId, slotIndex, current);
        if (String(value).trim() === "") {
          // Removido pela sanitização -> re-render para atualizar UI e botão
          renderPlayersList(modalityId, slotIndex, listEl, infoEl, addBtn);
        } else {
          updatePlayersInfo(modalityId, slotIndex, infoEl);
          if (addBtn) addBtn.disabled = readPlayers(modalityId, slotIndex).length >= 8;
        }
      });
      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "btn";
      removeBtn.textContent = "Remover";
      removeBtn.addEventListener("click", () => {
        const current = readPlayers(modalityId, slotIndex);
        current.splice(idx, 1);
        savePlayers(modalityId, slotIndex, current);
        renderPlayersList(modalityId, slotIndex, listEl, infoEl, addBtn);
      });
      row.appendChild(input);
      row.appendChild(removeBtn);
      listEl.appendChild(row);
    });
    updatePlayersInfo(modalityId, slotIndex, infoEl);

    // controla estado do botão adicionar (até 8)
    if (addBtn) addBtn.disabled = list.length >= 8;

    // foco no último quando solicitado
    if (options && options.focusLast) {
      const lastInput = listEl.querySelector('.players-row:last-child input');
      if (lastInput) lastInput.focus();
    }
  }

  function updatePlayersInfo(modalityId, slotIndex, infoEl) {
    const count = readPlayers(modalityId, slotIndex).length;
    if (infoEl) {
      infoEl.textContent = `${count}/8 jogadores${count >= 8 ? ' (limite atingido)' : ''}`;
    }
  }

  function shuffleArray(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  // ====== Ranking completo (1º ao 16º) ======
  function updateRanking(modalityId) {
    const r0 = [];
    for (let i = 0; i < MATCHES_PER_ROUND[0]; i++) r0.push(readMatch(modalityId, 0, i));
    const r1 = [];
    for (let i = 0; i < MATCHES_PER_ROUND[1]; i++) r1.push(readMatch(modalityId, 1, i));
    const r2 = [];
    for (let i = 0; i < MATCHES_PER_ROUND[2]; i++) r2.push(readMatch(modalityId, 2, i));
    const finalMatch = readMatch(modalityId, 3, 0);
    const thirdMatch = readMatch(modalityId, "third", 0);

    const listEl = document.getElementById(`${modalityId}-ranking-list`);
    if (!listEl) return;

    const names = buildRanking(modalityId, r0, r1, r2, finalMatch, thirdMatch);
    renderRankingList(listEl, names);
  }

  function buildRanking(modalityId, r0, r1, r2, finalMatch, thirdMatch) {
    const unknown = "—";

    const championObj = getWinner(finalMatch, modalityId, 3, 0);
    const viceObj = getLoser(finalMatch, modalityId, 3, 0);
    const thirdObj = getWinner(thirdMatch, modalityId, "third", 0);
    const fourthObj = getLoser(thirdMatch, modalityId, "third", 0);

    const first = championObj?.name || unknown;
    const second = viceObj?.name || unknown;
    const third = thirdObj?.name || unknown;
    const fourth = fourthObj?.name || unknown;

    // Perdedoras das quartas (5º ao 8º), ordenadas por critérios
    const qfLosers = [];
    for (let i = 0; i < 4; i++) {
      const m = r1[i];
      const loser = getLoser(m, modalityId, 1, i);
      if (loser && m) {
        const ls = lossStats(m, loser.name);
        qfLosers.push(ls);
      }
    }
    qfLosers.sort(compareLossStats);

    // Perdedoras das oitavas (9º ao 16º)
    const r16Losers = [];
    for (let i = 0; i < 8; i++) {
      const m = r0[i];
      const loser = getLoser(m, modalityId, 0, i);
      if (loser && m) {
        const ls = lossStats(m, loser.name);
        r16Losers.push(ls);
      }
    }
    r16Losers.sort(compareLossStats);

    const ranked = [first, second, third, fourth];
    // 5º-8º
    for (let i = 0; i < 4; i++) ranked.push(qfLosers[i]?.team || unknown);
    // 9º-16º
    for (let i = 0; i < 8; i++) ranked.push(r16Losers[i]?.team || unknown);

    // Garante 16 posições
    while (ranked.length < 16) ranked.push(unknown);
    return ranked;
  }

  function renderRankingList(listEl, names) {
    listEl.innerHTML = "";
    names.forEach((name, idx) => {
      const li = document.createElement("li");
      const placeSpan = document.createElement("span");
      placeSpan.className = "place";
      placeSpan.textContent = `${idx + 1}º`;
      li.appendChild(placeSpan);
      li.appendChild(document.createTextNode(` ${name || "—"}`));
      listEl.appendChild(li);
    });
  }

  function lossStats(match, loserName) {
    // Retorna stats do jogo que o time perdeu: margem e gols marcados
    if (!match || !loserName) return { team: loserName || "", margin: Infinity, goalsFor: -1 };
    const { nameA, nameB, scoreA, scoreB } = match;
    if (scoreA === null || scoreB === null) return { team: loserName, margin: Infinity, goalsFor: -1 };
    const isA = loserName === nameA;
    const isB = loserName === nameB;
    const loserScore = isA ? scoreA : isB ? scoreB : null;
    const winnerScore = isA ? scoreB : isB ? scoreA : null;
    if (loserScore === null || winnerScore === null) return { team: loserName, margin: Infinity, goalsFor: -1 };
    return { team: loserName, margin: Math.max(0, winnerScore - loserScore), goalsFor: loserScore };
  }

  function compareLossStats(a, b) {
    // Menor margem é melhor; em seguida mais gols marcados; depois alfabético
    if (a?.margin !== b?.margin) return (a?.margin ?? Infinity) - (b?.margin ?? Infinity);
    if (a?.goalsFor !== b?.goalsFor) return (b?.goalsFor ?? -1) - (a?.goalsFor ?? -1);
    const na = (a?.team || "").toLowerCase();
    const nb = (b?.team || "").toLowerCase();
    return na.localeCompare(nb);
  }
})();


