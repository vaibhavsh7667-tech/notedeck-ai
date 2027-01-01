function escapePdfString(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

/**
 * Builds a minimal, valid PDF 1.4 binary buffer with selectable text across
 * one or more pages. Used for the optional "Try a sample lecture PDF" trigger
 * and deterministic test fixtures without shipping mock quiz data.
 */
export function buildValidPdfBytes(pageLines: string[][]): Uint8Array {
  const objects: string[] = [];

  // Object 1: Catalog
  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  const pageCount = Math.max(1, pageLines.length);
  const pageObjectIds: number[] = [];
  for (let i = 0; i < pageCount; i++) {
    pageObjectIds.push(4 + i * 2);
  }

  // Object 2: Pages tree
  objects.push(
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjectIds
      .map((id) => `${id} 0 R`)
      .join(' ')}] /Count ${pageCount} >>\nendobj\n`
  );

  // Object 3: Built-in Helvetica Type1 font
  objects.push(
    '3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n'
  );

  // Page & Content stream objects
  pageLines.forEach((lines, index) => {
    const pageObjId = 4 + index * 2;
    const streamObjId = pageObjId + 1;

    const streamCommands = ['BT', '/F1 11 Tf', '54 740 Td', '16 TL'];
    lines.forEach((line, lineIndex) => {
      const escaped = escapePdfString(line);
      if (lineIndex === 0) {
        streamCommands.push(`(${escaped}) Tj`);
      } else {
        streamCommands.push(`T* (${escaped}) Tj`);
      }
    });
    streamCommands.push('ET');
    const streamBody = streamCommands.join('\n');

    objects.push(
      `${pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${streamObjId} 0 R >>\nendobj\n`
    );
    objects.push(
      `${streamObjId} 0 obj\n<< /Length ${streamBody.length} >>\nstream\n${streamBody}\nendstream\nendobj\n`
    );
  });

  const header = '%PDF-1.4\n';
  let body = header;
  const offsets: number[] = [0];

  for (const obj of objects) {
    offsets.push(body.length);
    body += obj;
  }

  const xrefStart = body.length;
  let xref = `xref\n0 ${objects.length + 1}\n`;
  xref += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i++) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }

  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

  return new TextEncoder().encode(body + xref + trailer);
}

export function createSampleStudyNotesPdfFile(): File {
  const pages: string[][] = [
    [
      'BIO 204 Lecture Notes: Cellular Respiration and ATP Synthesis',
      '1. Overview of Metabolic Pathways',
      'Cellular respiration converts biochemical energy from nutrients into adenosine triphosphate (ATP).',
      'In eukaryotic cells, glycolysis occurs in the cytosol while the citric acid cycle and oxidative',
      'phosphorylation take place inside the mitochondria. The complete oxidation of one glucose',
      'molecule yields approximately 30 to 32 ATP under aerobic conditions.',
      '2. Glycolysis (Embden-Meyerhof Pathway)',
      'Glycolysis splits one six-carbon glucose molecule into two three-carbon pyruvate molecules.',
      'The energy investment phase consumes 2 ATP via hexokinase and phosphofructokinase-1 (PFK-1).',
      'The energy payoff phase generates 4 ATP by substrate-level phosphorylation and 2 NADH.',
      'Net yield per glucose: 2 pyruvate, 2 ATP, and 2 NADH.',
    ],
    [
      '3. Pyruvate Oxidation and the Citric Acid Cycle',
      'Before entering the Krebs cycle, pyruvate is transported into the mitochondrial matrix and',
      'converted into acetyl-CoA by the pyruvate dehydrogenase complex, releasing CO2 and NADH.',
      'Each turn of the citric acid cycle oxidizes one acetyl group into two CO2 molecules while',
      'producing 3 NADH, 1 FADH2, and 1 GTP (or ATP). Because one glucose generates two pyruvate',
      'molecules, the cycle turns twice per glucose.',
      '4. Oxidative Phosphorylation and Chemiosmosis',
      'Electrons from NADH and FADH2 travel through Complexes I through IV of the electron transport',
      'chain embedded in the inner mitochondrial membrane. Oxygen serves as the final electron',
      'acceptor, forming water. Proton pumping builds an electrochemical gradient called the',
      'proton-motive force, which drives ATP synthase to phosphorylate ADP into ATP.',
    ],
  ];

  const bytes = buildValidPdfBytes(pages);
  const copy = new Uint8Array(bytes.length);
  copy.set(bytes);
  return new File([copy.buffer], 'bio204-cellular-respiration-notes.pdf', {
    type: 'application/pdf',
  });
}
