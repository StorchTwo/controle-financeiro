// ==========================================================
// LerPlanilha — lê arquivos .xlsx (Excel) e .csv no próprio navegador,
// sem bibliotecas externas. Devolve { abas: [{ nome, linhas: [[célula, …], …] }] }.
// Um .xlsx é um .zip com arquivos XML dentro; aqui abrimos o zip (método
// "guardado" ou "deflate"), lemos os textos compartilhados e cada aba.
// ==========================================================
const LerPlanilha = (() => {
  const u16 = (b, i) => b[i] | (b[i + 1] << 8);
  const u32 = (b, i) => (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0;

  /** Lista os arquivos do .zip (pelo diretório central, no fim do arquivo) */
  function entradasZip(b) {
    let fim = -1;
    for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) {
      if (u32(b, i) === 0x06054b50) { fim = i; break; }
    }
    if (fim < 0) throw new Error("O arquivo não parece ser um .xlsx válido.");
    const total = u16(b, fim + 10);
    let p = u32(b, fim + 16);
    const dec = new TextDecoder();
    const lista = new Map();
    for (let k = 0; k < total; k++) {
      if (u32(b, p) !== 0x02014b50) break;
      const metodo = u16(b, p + 10), tam = u32(b, p + 20);
      const nLen = u16(b, p + 28), xLen = u16(b, p + 30), cLen = u16(b, p + 32);
      const local = u32(b, p + 42);
      const nome = dec.decode(b.subarray(p + 46, p + 46 + nLen));
      lista.set(nome, { metodo, tam, local });
      p += 46 + nLen + xLen + cLen;
    }
    return lista;
  }

  async function lerEntrada(b, e) {
    const ini = e.local + 30 + u16(b, e.local + 26) + u16(b, e.local + 28);
    const dados = b.subarray(ini, ini + e.tam);
    if (e.metodo === 0) return new TextDecoder().decode(dados);
    if (e.metodo !== 8) throw new Error("Compressão do arquivo não suportada.");
    const fluxo = new Blob([dados]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return new Response(fluxo).text();
  }

  const xml = (txt) => new DOMParser().parseFromString(txt, "application/xml");
  const filhos = (el, nome) => [...el.getElementsByTagName("*")].filter((x) => x.localName === nome);
  const colIndice = (ref) => { const m = /^([A-Z]+)/.exec(ref || ""); let n = 0; for (const ch of m ? m[1] : "A") n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; };

  async function lerXlsx(buf) {
    const b = new Uint8Array(buf);
    const z = entradasZip(b);
    const ler = async (nome) => (z.has(nome) ? lerEntrada(b, z.get(nome)) : null);

    // Textos compartilhados (as células de texto apontam para esta lista)
    const sst = [];
    const ss = await ler("xl/sharedStrings.xml");
    if (ss) filhos(xml(ss), "si").forEach((si) => sst.push(filhos(si, "t").map((t) => t.textContent).join("")));

    // Nomes das abas e o arquivo de cada uma
    const wb = xml(await ler("xl/workbook.xml"));
    const rels = xml((await ler("xl/_rels/workbook.xml.rels")) || "<r/>");
    const alvo = new Map(filhos(rels, "Relationship").map((r) => [r.getAttribute("Id"), r.getAttribute("Target")]));
    const abas = [];
    for (const sh of filhos(wb, "sheet")) {
      const rid = sh.getAttribute("r:id") || sh.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id");
      let caminho = alvo.get(rid) || "";
      caminho = caminho.startsWith("/") ? caminho.slice(1) : "xl/" + caminho.replace(/^\.\//, "");
      const txt = await ler(caminho);
      if (!txt) continue;
      const linhas = [];
      for (const row of filhos(xml(txt), "row")) {
        const r = Number(row.getAttribute("r")) - 1;
        const linha = [];
        for (const c of filhos(row, "c")) {
          const tipo = c.getAttribute("t");
          const v = filhos(c, "v")[0];
          let val = "";
          if (tipo === "s") val = sst[Number(v ? v.textContent : -1)] ?? "";
          else if (tipo === "inlineStr") val = filhos(c, "t").map((t) => t.textContent).join("");
          else if (tipo === "b") val = v ? v.textContent === "1" : "";
          else if (v) val = tipo === "str" || tipo === "e" ? v.textContent : Number(v.textContent);
          linha[colIndice(c.getAttribute("r"))] = val;
        }
        linhas[r >= 0 ? r : linhas.length] = Array.from(linha, (x) => (x === undefined ? "" : x));
      }
      abas.push({ nome: sh.getAttribute("name") || `Aba ${abas.length + 1}`, linhas: Array.from(linhas, (x) => x || []) });
    }
    if (!abas.length) throw new Error("Não encontrei nenhuma aba com dados no arquivo.");
    return { abas };
  }

  function lerCsv(txt) {
    txt = txt.replace(/^﻿/, "");
    const linhas = txt.split(/\r?\n/);
    const conta = (c) => (linhas[0] || "").split(c).length - 1;
    const sep = [";", ",", "\t"].sort((a, b) => conta(b) - conta(a))[0];
    const dividir = (l) => {
      const out = []; let cur = "", aspas = false;
      for (let i = 0; i < l.length; i++) {
        const ch = l[i];
        if (ch === '"') { if (aspas && l[i + 1] === '"') { cur += '"'; i++; } else aspas = !aspas; }
        else if (ch === sep && !aspas) { out.push(cur.trim()); cur = ""; }
        else cur += ch;
      }
      out.push(cur.trim());
      return out;
    };
    return { abas: [{ nome: "CSV", linhas: linhas.map(dividir) }] };
  }

  /** Lê um File (.xlsx ou .csv) */
  async function ler(arquivo) {
    const nome = (arquivo.name || "").toLowerCase();
    if (nome.endsWith(".csv") || nome.endsWith(".txt")) {
      let txt = await arquivo.text();
      if (txt.includes("�")) txt = new TextDecoder("iso-8859-1").decode(await arquivo.arrayBuffer());
      return lerCsv(txt);
    }
    if (nome.endsWith(".xls")) throw new Error("Arquivos .xls (Excel antigo) não são suportados. No Excel, use Arquivo → Salvar como → .xlsx.");
    return lerXlsx(await arquivo.arrayBuffer());
  }

  return { ler, lerXlsx, lerCsv };
})();
