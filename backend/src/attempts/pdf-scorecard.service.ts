import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import { AuditActionType, Difficulty, QuizMode } from '../common/enums';
import { AuditLog } from '../entities/audit-log.entity';
import { QuizAttempt } from '../entities/quiz-attempt.entity';

export type ScorecardAccent = 'forest' | 'ocean' | 'teal' | 'ember';
export type ScorecardThemeMode = 'light' | 'dark';

export interface ScorecardPdfOptions {
  accent?: string;
  theme?: string;
}

interface ResolvedPalette {
  accentKey: ScorecardAccent;
  mode: ScorecardThemeMode;
  shellBg: string;
  cardBg: string;
  cardBorder: string;
  softBg: string;
  softAltBg: string;
  accent: string;
  accentEnd: string;
  accentSoft: string;
  accentText: string;
  heroFrom: string;
  heroTo: string;
  primaryText: string;
  secondaryText: string;
  mutedText: string;
  divider: string;
  trackBg: string;
  passBg: string;
  passBorder: string;
  passText: string;
  failBg: string;
  failBorder: string;
  failText: string;
  warnBg: string;
  warnBorder: string;
  warnText: string;
  skipBg: string;
  skipText: string;
}

const ACCENT_HEX: Record<
  ScorecardAccent,
  {
    accent: string;
    accentEnd: string;
    heroFrom: string;
    heroTo: string;
    shellLight: string;
    cardBorderLight: string;
    softLight: string;
    accentTextLight: string;
    shellDark: string;
    cardDark: string;
    cardBorderDark: string;
    softDark: string;
    softAltDark: string;
    accentTextDark: string;
  }
> = {
  forest: {
    accent: '#155734',
    accentEnd: '#207245',
    heroFrom: '#0F3B24',
    heroTo: '#1A5D39',
    shellLight: '#F4F6F4',
    cardBorderLight: '#DCE4DE',
    softLight: '#E8F2EC',
    accentTextLight: '#14532D',
    shellDark: '#0B0E0C',
    cardDark: '#131815',
    cardBorderDark: '#26312A',
    softDark: '#19241D',
    softAltDark: '#1A201C',
    accentTextDark: '#6EE7B7',
  },
  ocean: {
    accent: '#1D4ED8',
    accentEnd: '#2563EB',
    heroFrom: '#102A63',
    heroTo: '#1D4ED8',
    shellLight: '#F4F7FA',
    cardBorderLight: '#DCE4F0',
    softLight: '#EBF1FC',
    accentTextLight: '#1E40AF',
    shellDark: '#0B0D12',
    cardDark: '#131720',
    cardBorderDark: '#252E3E',
    softDark: '#192234',
    softAltDark: '#1A202B',
    accentTextDark: '#93C5FD',
  },
  teal: {
    accent: '#0F766E',
    accentEnd: '#0D9488',
    heroFrom: '#0B423E',
    heroTo: '#0F766E',
    shellLight: '#F3F8F7',
    cardBorderLight: '#D8E7E5',
    softLight: '#E6F4F2',
    accentTextLight: '#0F766E',
    shellDark: '#0A0F0E',
    cardDark: '#121918',
    cardBorderDark: '#243331',
    softDark: '#172624',
    softAltDark: '#192220',
    accentTextDark: '#5EEAD4',
  },
  ember: {
    accent: '#B44419',
    accentEnd: '#D9531E',
    heroFrom: '#591D0B',
    heroTo: '#A63A14',
    shellLight: '#FAF6F4',
    cardBorderLight: '#EADCD5',
    softLight: '#F9EDE7',
    accentTextLight: '#9A3412',
    shellDark: '#110C0A',
    cardDark: '#1A1310',
    cardBorderDark: '#352620',
    softDark: '#291D18',
    softAltDark: '#231A16',
    accentTextDark: '#FDBA74',
  },
};

function resolvePalette(options?: ScorecardPdfOptions): ResolvedPalette {
  const accentRaw = (options?.accent ?? '').toLowerCase();
  const accentKey: ScorecardAccent =
    accentRaw === 'ocean' ||
    accentRaw === 'teal' ||
    accentRaw === 'ember' ||
    accentRaw === 'forest'
      ? accentRaw
      : 'forest';
  const mode: ScorecardThemeMode =
    options?.theme?.toLowerCase() === 'dark' ? 'dark' : 'light';
  const base = ACCENT_HEX[accentKey];

  if (mode === 'dark') {
    return {
      accentKey,
      mode,
      shellBg: base.shellDark,
      cardBg: base.cardDark,
      cardBorder: base.cardBorderDark,
      softBg: base.softDark,
      softAltBg: base.softAltDark,
      accent: base.accent,
      accentEnd: base.accentEnd,
      accentSoft: base.softDark,
      accentText: base.accentTextDark,
      heroFrom: base.heroFrom,
      heroTo: base.heroTo,
      primaryText: '#F4F7F5',
      secondaryText: '#C5D0C9',
      mutedText: '#96A39B',
      divider: '#26312A',
      trackBg: '#222B25',
      passBg: '#122B1E',
      passBorder: '#1E5236',
      passText: '#6EE7B7',
      failBg: '#30151B',
      failBorder: '#632634',
      failText: '#FDA4AF',
      warnBg: '#2E2212',
      warnBorder: '#5C431D',
      warnText: '#FCD34D',
      skipBg: '#1E2420',
      skipText: '#9BA89F',
    };
  }

  return {
    accentKey,
    mode,
    shellBg: base.shellLight,
    cardBg: '#FFFFFF',
    cardBorder: base.cardBorderLight,
    softBg: base.softLight,
    softAltBg: '#F4F5F4',
    accent: base.accent,
    accentEnd: base.accentEnd,
    accentSoft: base.softLight,
    accentText: base.accentTextLight,
    heroFrom: base.heroFrom,
    heroTo: base.heroTo,
    primaryText: '#171D19',
    secondaryText: '#4B564F',
    mutedText: '#728077',
    divider: '#E6EBE7',
    trackBg: '#E6EBE7',
    passBg: '#E6F5EC',
    passBorder: '#B9E2C9',
    passText: '#14532D',
    failBg: '#FCEBEC',
    failBorder: '#F5C2C7',
    failText: '#991B1B',
    warnBg: '#FEF3DF',
    warnBorder: '#F7D79E',
    warnText: '#92400E',
    skipBg: '#EFF2F0',
    skipText: '#5A655E',
  };
}

function getStudentAvatarColors(
  avatarColor: string | null | undefined,
  palette: ResolvedPalette,
): { bg: string; fg: string } {
  switch (avatarColor) {
    case 'emerald':
      return { bg: '#C8EBD2', fg: '#14532D' };
    case 'violet':
      return { bg: '#E5D5F8', fg: '#4C1D95' };
    case 'rose':
      return { bg: '#FAD1D4', fg: '#881337' };
    case 'amber':
      return { bg: '#F5CEB8', fg: '#4B2410' };
    case 'indigo':
      return palette.accentKey === 'ocean'
        ? { bg: '#D6E4FA', fg: '#1E3A8A' }
        : { bg: '#F5CEB8', fg: '#4B2410' };
    default:
      return { bg: '#C8EBD2', fg: '#14532D' };
  }
}

function sanitizePdfText(value?: string | null): string {
  if (!value) return '';
  return value
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\t/g, ' ')
    .replace(/≥/g, '>=')
    .replace(/≤/g, '<=')
    .replace(/→/g, '->')
    .replace(/←/g, '<-')
    .replace(/[✓✔]/g, 'OK')
    .replace(/[✕✖]/g, 'X')
    .replace(/≠/g, '!=')
    .replace(/≈/g, '~')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(
      /[^\u0020-\u00FF\u2013\u2014\u2018\u2019\u201C\u201D\u2022\n]/g,
      ' ',
    )
    .replace(/ {2,}/g, ' ')
    .trim();
}

function getInitials(name?: string | null): string {
  const cleaned = sanitizePdfText(name);
  const parts = cleaned.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
  }
  return (parts[0]?.slice(0, 2) ?? 'ST').toUpperCase();
}

function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  if (m === 0) return `${s}s`;
  return `${m}m ${s}s`;
}

function formatDateTime(dateInput?: Date | string | null): string {
  if (!dateInput) return 'N/A';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return 'N/A';
  return d.toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

@Injectable()
export class PdfScorecardService {
  async generateScorecardPdf(
    attempt: QuizAttempt,
    options?: ScorecardPdfOptions,
  ): Promise<Buffer> {
    const palette = resolvePalette(options);

    return new Promise((resolve, reject) => {
      const safeQuizTitle = sanitizePdfText(attempt.quiz?.title) || 'Assessment';
      const safeStudentName =
        sanitizePdfText(attempt.student?.full_name) || 'Student';

      const doc = new PDFDocument({
        size: 'A4',
        margins: { top: 40, bottom: 16, left: 40, right: 40 },
        bufferPages: true,
        info: {
          Title: `Quizora Scorecard - ${safeQuizTitle}`,
          Author: 'Quizora Smart Assessment Platform',
          Subject: `Official Scorecard for ${safeStudentName}`,
        },
      });

      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', (err) => reject(err));

      const MARGIN = 40;
      const PAGE_W = doc.page.width;
      const PAGE_H = doc.page.height;
      const CW = PAGE_W - MARGIN * 2;
      const FOOTER_SAFE_Y = PAGE_H - 56;
      const CONT_TOP_Y = 76;

      const paintPageCanvas = () => {
        doc.rect(0, 0, PAGE_W, PAGE_H).fill(palette.shellBg);
      };

      const fitSingleLine = (
        text: string,
        fontName: string,
        fontSize: number,
        maxWidth: number,
      ): string => {
        const clean = sanitizePdfText(text).replace(/\n+/g, ' ');
        doc.font(fontName).fontSize(fontSize);
        if (doc.widthOfString(clean) <= maxWidth) return clean;
        const ellipsis = '...';
        const ellW = doc.widthOfString(ellipsis);
        let lo = 0;
        let hi = clean.length;
        while (lo < hi) {
          const mid = Math.ceil((lo + hi) / 2);
          if (doc.widthOfString(clean.slice(0, mid)) + ellW <= maxWidth) {
            lo = mid;
          } else {
            hi = mid - 1;
          }
        }
        return `${clean.slice(0, Math.max(0, lo)).trimEnd()}${ellipsis}`;
      };

      const measureText = (
        text: string,
        fontName: string,
        fontSize: number,
        width: number,
      ): number => {
        doc.font(fontName).fontSize(fontSize);
        return Math.max(
          fontSize * 1.18,
          doc.heightOfString(sanitizePdfText(text) || ' ', {
            width,
            lineGap: 1.5,
          }),
        );
      };

      const drawCardFrame = (
        x: number,
        topY: number,
        w: number,
        h: number,
        radius = 14,
        fill = palette.cardBg,
        stroke = palette.cardBorder,
      ) => {
        doc.roundedRect(x, topY, w, h, radius).fillAndStroke(fill, stroke);
      };

      const drawBadgePill = (
        x: number,
        topY: number,
        label: string,
        bg: string,
        fg: string,
        opts?: {
          border?: string;
          fontSize?: number;
          padX?: number;
          height?: number;
          destination?: string;
        },
      ): number => {
        const fontSize = opts?.fontSize ?? 7.5;
        const padX = opts?.padX ?? 8;
        const height = opts?.height ?? 17;
        const safeLabel = sanitizePdfText(label) || ' ';
        doc.font('Helvetica-Bold').fontSize(fontSize);
        const w = Math.ceil(doc.widthOfString(safeLabel)) + padX * 2;
        if (opts?.border) {
          doc
            .roundedRect(x, topY, w, height, height / 2)
            .fillAndStroke(bg, opts.border);
        } else {
          doc.roundedRect(x, topY, w, height, height / 2).fill(bg);
        }
        doc
          .fillColor(fg)
          .text(safeLabel, x + padX, topY + (height - fontSize) / 2 - 0.5, {
            width: w - padX * 2,
            lineBreak: false,
            destination: opts?.destination,
          });
        return w;
      };

      const drawContinuationHeader = () => {
        doc.rect(0, 0, PAGE_W, 56).fill(palette.heroFrom);
        const titleTxt = fitSingleLine(
          `QUIZORA  |  ${safeQuizTitle}`,
          'Helvetica-Bold',
          11,
          CW - 135,
        );
        doc
          .fillColor('#FFFFFF')
          .font('Helvetica-Bold')
          .fontSize(11)
          .text(titleTxt, MARGIN, 18, { width: CW - 135, lineBreak: false });
        doc
          .fillColor('#D6E5DC')
          .font('Helvetica')
          .fontSize(8.5)
          .text(
            fitSingleLine(
              `Candidate: ${safeStudentName}`,
              'Helvetica',
              8.5,
              CW - 135,
            ),
            MARGIN,
            34,
            { width: CW - 135, lineBreak: false },
          );

        const btnW = 114;
        const btnH = 22;
        const btnX = MARGIN + CW - btnW;
        const btnY = 17;
        doc
          .roundedRect(btnX, btnY, btnW, btnH, btnH / 2)
          .fill(palette.accentEnd);
        doc
          .fillColor('#FFFFFF')
          .font('Helvetica-Bold')
          .fontSize(8)
          .text('<- Back to Summary', btnX, btnY + 7, {
            width: btnW,
            align: 'center',
            lineBreak: false,
          });
        doc.goTo(btnX, btnY, btnW, btnH, 'summary');
      };

      let y = MARGIN;

      const ensureSpace = (neededHeight: number): boolean => {
        if (y + neededHeight <= FOOTER_SAFE_Y) {
          return false;
        }
        doc.addPage();
        paintPageCanvas();
        drawContinuationHeader();
        y = CONT_TOP_Y;
        return true;
      };

      // ================================================================
      // PAGE 1: CALM HERO CARD
      // ================================================================
      paintPageCanvas();
      doc.outline.addItem('Summary & Overview');

      const heroLeftW = CW - 108;
      const categoryName =
        sanitizePdfText(attempt.quiz?.category?.name) || 'General Track';
      const heroSubText = sanitizePdfText(
        `${categoryName}  |  Prepared for ${safeStudentName}`,
      );

      const heroTitleH = measureText(
        safeQuizTitle,
        'Helvetica-Bold',
        18,
        heroLeftW,
      );
      const heroSubH = measureText(heroSubText, 'Helvetica', 9.5, heroLeftW);
      const heroH = Math.max(
        126,
        20 + 14 + heroTitleH + 5 + heroSubH + 12 + 20 + 18,
      );

      doc.save();
      doc.roundedRect(MARGIN, y, CW, heroH, 18).clip();
      const heroGrad = doc.linearGradient(MARGIN, y, MARGIN + CW, y + heroH);
      heroGrad.stop(0, palette.heroFrom).stop(1, palette.heroTo);
      doc.rect(MARGIN, y, CW, heroH).fill(heroGrad);

      doc.circle(MARGIN + CW - 40, y + 18, 64).fillOpacity(0.08).fill('#FFFFFF');
      doc
        .circle(MARGIN + CW - 120, y + heroH + 8, 52)
        .fillOpacity(0.05)
        .fill('#FFFFFF');
      doc.fillOpacity(1);
      doc.restore();

      const heroInnerX = MARGIN + 22;
      let hy = y + 18;
      doc
        .fillColor('#D6E7DD')
        .font('Helvetica-Bold')
        .fontSize(8)
        .text('QUIZORA  |  OFFICIAL ASSESSMENT SCORECARD', heroInnerX, hy, {
          width: heroLeftW,
          destination: 'summary',
          lineBreak: false,
        });
      hy += 15;

      doc
        .fillColor('#FFFFFF')
        .font('Helvetica-Bold')
        .fontSize(18)
        .text(safeQuizTitle, heroInnerX, hy, {
          width: heroLeftW,
          lineGap: 1.5,
        });
      hy += heroTitleH + 5;

      doc
        .fillColor('#E4EEE8')
        .font('Helvetica')
        .fontSize(9.5)
        .text(heroSubText, heroInnerX, hy, {
          width: heroLeftW,
          lineGap: 1.2,
        });
      hy += heroSubH + 12;

      const isProctored = attempt.quiz?.mode === QuizMode.PROCTORED_EXAM;
      let pillX = heroInnerX;
      pillX +=
        drawBadgePill(
          pillX,
          hy,
          isProctored ? 'PROCTORED EXAM' : 'PRACTICE MODE',
          '#FFFFFF',
          palette.accent,
          { fontSize: 7.5, padX: 9, height: 18 },
        ) + 7;

      const outcomeLabel =
        attempt.submitted_at === null
          ? 'IN PROGRESS'
          : attempt.passed
            ? 'PASSED'
            : 'NOT PASSED';
      const outcomeColors =
        attempt.submitted_at === null
          ? { bg: palette.warnBg, fg: palette.warnText }
          : attempt.passed
            ? { bg: '#C8EBD2', fg: '#14532D' }
            : { bg: '#FAD1D4', fg: '#881337' };
      pillX +=
        drawBadgePill(pillX, hy, outcomeLabel, outcomeColors.bg, outcomeColors.fg, {
          fontSize: 7.5,
          padX: 9,
          height: 18,
        }) + 7;

      drawBadgePill(
        pillX,
        hy,
        `STATUS: ${attempt.status}`,
        palette.softBg,
        palette.accentText,
        { fontSize: 7.5, padX: 9, height: 18 },
      );

      // Right circular pastel student initials emblem
      const avatarStyle = getStudentAvatarColors(
        attempt.student?.avatar_color,
        palette,
      );
      const avatarCenterX = MARGIN + CW - 48;
      const avatarCenterY = y + heroH / 2;
      doc
        .circle(avatarCenterX, avatarCenterY, 28)
        .fillOpacity(0.22)
        .fill('#FFFFFF')
        .fillOpacity(1);
      doc.circle(avatarCenterX, avatarCenterY, 24).fill(avatarStyle.bg);
      doc
        .fillColor(avatarStyle.fg)
        .font('Helvetica-Bold')
        .fontSize(16)
        .text(getInitials(safeStudentName), avatarCenterX - 24, avatarCenterY - 8, {
          width: 48,
          align: 'center',
          lineBreak: false,
        });

      y += heroH + 14;

      // ================================================================
      // CANDIDATE & SESSION TELEMETRY CARD (Zero-Overlap Dynamic Columns)
      // ================================================================
      const answers = attempt.answers ?? [];
      const totalSecondsSpent = answers.reduce(
        (sum, a) => sum + (a.time_spent_seconds ?? 0),
        0,
      );
      const timeLimitMins = attempt.quiz?.duration_minutes ?? 0;

      const leftInfo: Array<[string, string]> = [
        ['Candidate', safeStudentName],
        ['Email', sanitizePdfText(attempt.student?.email) || 'N/A'],
        ...(attempt.student?.department
          ? ([['Department', sanitizePdfText(attempt.student.department)]] as Array<
              [string, string]
            >)
          : []),
        ['Category', categoryName],
        ...(attempt.quiz?.instructor?.full_name
          ? ([
              [
                'Instructor',
                sanitizePdfText(attempt.quiz.instructor.full_name),
              ],
            ] as Array<[string, string]>)
          : []),
      ];

      const rightInfo: Array<[string, string]> = [
        ['Attempt ID', `#${attempt.attempt_id.slice(0, 8).toUpperCase()}`],
        ['Started', formatDateTime(attempt.started_at)],
        [
          'Submitted',
          attempt.submitted_at
            ? formatDateTime(attempt.submitted_at)
            : 'In Progress',
        ],
        [
          'Duration',
          `${formatDuration(totalSecondsSpent)} used / ${timeLimitMins}m limit`,
        ],
        ['Passing Bar', `${attempt.quiz?.passing_score ?? 60}% required`],
      ];

      const metaPadX = 18;
      const metaPadY = 14;
      const colGap = 20;
      const colW = (CW - metaPadX * 2 - colGap) / 2;
      const labelW = 68;
      const valueW = colW - labelW - 6;

      const measureMetaColumn = (rows: Array<[string, string]>) => {
        let totalH = 0;
        const measured = rows.map(([lbl, val]) => {
          const valH = measureText(val, 'Helvetica-Bold', 9, valueW);
          const rowH = Math.max(14, valH) + 5;
          totalH += rowH;
          return { lbl, val, rowH };
        });
        return { totalH, measured };
      };

      const leftMeasured = measureMetaColumn(leftInfo);
      const rightMeasured = measureMetaColumn(rightInfo);
      const metaCardH =
        metaPadY * 2 + Math.max(leftMeasured.totalH, rightMeasured.totalH) - 4;

      ensureSpace(metaCardH + 12);
      drawCardFrame(MARGIN, y, CW, metaCardH, 14);

      const drawMetaColumn = (
        startX: number,
        startY: number,
        items: Array<{ lbl: string; val: string; rowH: number }>,
      ) => {
        let cy = startY;
        for (const item of items) {
          doc
            .fillColor(palette.mutedText)
            .font('Helvetica')
            .fontSize(8.5)
            .text(item.lbl, startX, cy + 0.5, {
              width: labelW,
              lineBreak: false,
            });
          doc
            .fillColor(palette.primaryText)
            .font('Helvetica-Bold')
            .fontSize(9)
            .text(sanitizePdfText(item.val), startX + labelW + 6, cy, {
              width: valueW,
              lineGap: 1.2,
            });
          cy += item.rowH;
        }
      };

      drawMetaColumn(MARGIN + metaPadX, y + metaPadY, leftMeasured.measured);
      doc
        .moveTo(MARGIN + metaPadX + colW + colGap / 2, y + 12)
        .lineTo(MARGIN + metaPadX + colW + colGap / 2, y + metaCardH - 12)
        .strokeColor(palette.divider)
        .lineWidth(0.75)
        .stroke();
      drawMetaColumn(
        MARGIN + metaPadX + colW + colGap,
        y + metaPadY,
        rightMeasured.measured,
      );

      y += metaCardH + 14;

      // ================================================================
      // 4 BUBBLY KPI CARDS ROW
      // ================================================================
      const correctCount = answers.filter((a) => a.is_correct).length;
      const skippedCount = answers.filter(
        (a) => a.selected_option_id === null,
      ).length;
      const incorrectCount = Math.max(
        0,
        answers.length - correctCount - skippedCount,
      );

      const kpiGap = 10;
      const kpiW = (CW - kpiGap * 3) / 4;
      const kpiH = 74;
      ensureSpace(kpiH + 12);

      const kpis: Array<{
        label: string;
        value: string;
        sub: string;
        dotBg: string;
        valColor: string;
      }> = [
        {
          label: 'MARKS EARNED',
          value: `${attempt.score} / ${attempt.total_marks}`,
          sub: `${answers.length} total questions`,
          dotBg: palette.accent,
          valColor: palette.primaryText,
        },
        {
          label: 'FINAL SCORE',
          value: `${attempt.percentage.toFixed(1)}%`,
          sub: `Target >= ${attempt.quiz?.passing_score ?? 60}%`,
          dotBg: '#3B82F6',
          valColor: palette.accentText,
        },
        {
          label: 'ACCURACY',
          value: `${correctCount} / ${answers.length}`,
          sub: `${incorrectCount} wrong  |  ${skippedCount} skipped`,
          dotBg: '#10B981',
          valColor: attempt.passed ? palette.passText : palette.failText,
        },
        {
          label: 'INTEGRITY',
          value: isProctored ? `${attempt.violation_count} Flags` : 'Practice',
          sub: `${attempt.status}`,
          dotBg:
            attempt.violation_count >= 3
              ? '#EF4444'
              : attempt.violation_count > 0
                ? '#F59E0B'
                : '#10B981',
          valColor:
            attempt.violation_count >= 3
              ? palette.failText
              : attempt.violation_count > 0
                ? palette.warnText
                : palette.primaryText,
        },
      ];

      kpis.forEach((kpi, idx) => {
        const kx = MARGIN + idx * (kpiW + kpiGap);
        drawCardFrame(kx, y, kpiW, kpiH, 14);
        doc.circle(kx + 16, y + 16, 4).fill(kpi.dotBg);
        doc
          .fillColor(palette.mutedText)
          .font('Helvetica-Bold')
          .fontSize(7)
          .text(kpi.label, kx + 25, y + 12.5, {
            width: kpiW - 35,
            lineBreak: false,
          });

        let valFont = 15;
        doc.font('Helvetica-Bold').fontSize(valFont);
        while (doc.widthOfString(kpi.value) > kpiW - 24 && valFont > 10.5) {
          valFont -= 0.5;
          doc.fontSize(valFont);
        }
        doc
          .fillColor(kpi.valColor)
          .text(kpi.value, kx + 14, y + 29, {
            width: kpiW - 28,
            lineBreak: false,
          });

        doc
          .fillColor(palette.secondaryText)
          .font('Helvetica')
          .fontSize(7.8)
          .text(
            fitSingleLine(kpi.sub, 'Helvetica', 7.8, kpiW - 28),
            kx + 14,
            y + 52,
            { width: kpiW - 28, lineBreak: false },
          );
      });

      y += kpiH + 14;

      // ================================================================
      // PERFORMANCE BAR & DIFFICULTY MASTERY CARD
      // ================================================================
      doc.outline.addItem('Performance & Difficulty Breakdown');
      const perfCardH = 122;
      ensureSpace(perfCardH + 14);
      drawCardFrame(MARGIN, y, CW, perfCardH, 14);

      doc
        .fillColor(palette.primaryText)
        .font('Helvetica-Bold')
        .fontSize(11)
        .text('Score Progress & Difficulty Mastery', MARGIN + 16, y + 14, {
          width: CW - 180,
          lineBreak: false,
        });

      const pctClamped = Math.max(0, Math.min(100, attempt.percentage));
      const passPctClamped = Math.max(
        0,
        Math.min(100, attempt.quiz?.passing_score ?? 60),
      );
      doc
        .fillColor(palette.mutedText)
        .font('Helvetica-Bold')
        .fontSize(8.5)
        .text(
          `${pctClamped.toFixed(1)}% vs ${passPctClamped}% Threshold`,
          MARGIN + CW - 170,
          y + 15.5,
          { width: 154, align: 'right', lineBreak: false },
        );

      const barX = MARGIN + 16;
      const barY = y + 36;
      const barW = CW - 32;
      const barH = 10;
      doc.roundedRect(barX, barY, barW, barH, 5).fill(palette.trackBg);
      const fillW = Math.max(pctClamped > 0 ? 10 : 0, (barW * pctClamped) / 100);
      if (fillW > 0) {
        doc
          .roundedRect(barX, barY, fillW, barH, 5)
          .fill(attempt.passed ? palette.accentEnd : '#E11D48');
      }
      const tickX = barX + (barW * passPctClamped) / 100;
      doc
        .moveTo(tickX, barY - 3)
        .lineTo(tickX, barY + barH + 3)
        .strokeColor(palette.primaryText)
        .lineWidth(1.5)
        .stroke();

      const diffs: Difficulty[] = [
        Difficulty.EASY,
        Difficulty.MEDIUM,
        Difficulty.HARD,
      ];
      const diffGap = 10;
      const diffW = (CW - 32 - diffGap * 2) / 3;
      const diffY = y + 58;
      const diffH = 48;

      diffs.forEach((level, idx) => {
        const subset = answers.filter(
          (a) => (a.question?.declared_difficulty ?? Difficulty.MEDIUM) === level,
        );
        const subCorrect = subset.filter((a) => a.is_correct).length;
        const subTime = subset.reduce(
          (s, a) => s + (a.time_spent_seconds ?? 0),
          0,
        );
        const avgSec =
          subset.length > 0 ? Math.round(subTime / subset.length) : 0;
        const subPct =
          subset.length > 0
            ? `${Math.round((subCorrect / subset.length) * 100)}%`
            : '0%';

        const dx = MARGIN + 16 + idx * (diffW + diffGap);
        doc.roundedRect(dx, diffY, diffW, diffH, 10).fill(palette.softAltBg);

        const levelAccent =
          level === Difficulty.EASY
            ? palette.passText
            : level === Difficulty.HARD
              ? palette.failText
              : palette.warnText;
        doc
          .fillColor(levelAccent)
          .font('Helvetica-Bold')
          .fontSize(8)
          .text(level, dx + 12, diffY + 9, {
            width: diffW - 24,
            lineBreak: false,
          });

        doc
          .fillColor(palette.primaryText)
          .font('Helvetica-Bold')
          .fontSize(11)
          .text(
            subset.length > 0
              ? `${subCorrect}/${subset.length} (${subPct})`
              : '0 items',
            dx + 12,
            diffY + 23,
            { width: diffW - 76, lineBreak: false },
          );

        if (subset.length > 0) {
          doc
            .fillColor(palette.mutedText)
            .font('Helvetica')
            .fontSize(8)
            .text(`avg ${avgSec}s`, dx + diffW - 62, diffY + 25, {
              width: 50,
              align: 'right',
              lineBreak: false,
            });
        }
      });

      y += perfCardH + 14;

      // ================================================================
      // PROCTORING INTEGRITY SECTION
      // ================================================================
      const violationEvents: AuditLog[] = (attempt.audit_logs ?? []).filter(
        (l) =>
          l.action_type === AuditActionType.TAB_SWITCH ||
          l.action_type === AuditActionType.WINDOW_BLUR ||
          l.action_type === AuditActionType.FULLSCREEN_EXIT,
      );

      if (isProctored || attempt.violation_count > 0 || violationEvents.length > 0) {
        const logsToRender = violationEvents.slice(0, 8);
        const hasExtraLogs = violationEvents.length > 8;
        const msgText =
          attempt.violation_count === 0 && logsToRender.length === 0
            ? 'Candidate remained inside the active assessment window throughout the full timed session.'
            : `Recorded violation count: ${attempt.violation_count}. Detailed audit events matched attempt status ${attempt.status}.`;
        const rowsHeight =
          logsToRender.length > 0
            ? logsToRender.length * 16 + (hasExtraLogs ? 16 : 0) + 6
            : measureText(msgText, 'Helvetica', 8.5, CW - 32) + 4;
        const proctorH = 44 + rowsHeight;
        ensureSpace(proctorH + 14);

        const isClean = attempt.violation_count === 0 && logsToRender.length === 0;
        drawCardFrame(
          MARGIN,
          y,
          CW,
          proctorH,
          14,
          isClean
            ? palette.passBg
            : attempt.violation_count >= 3
              ? palette.failBg
              : palette.warnBg,
          isClean
            ? palette.passBorder
            : attempt.violation_count >= 3
              ? palette.failBorder
              : palette.warnBorder,
        );

        const titleColor = isClean
          ? palette.passText
          : attempt.violation_count >= 3
            ? palette.failText
            : palette.warnText;
        doc
          .fillColor(titleColor)
          .font('Helvetica-Bold')
          .fontSize(10.5)
          .text(
            isClean
              ? 'Proctoring Integrity Verified — Zero Focus Violations'
              : `Proctoring Integrity Audit (${attempt.violation_count} Violation${attempt.violation_count === 1 ? '' : 's'})`,
            MARGIN + 16,
            y + 14,
            { width: CW - 32, lineBreak: false },
          );

        if (logsToRender.length === 0) {
          doc
            .fillColor(palette.secondaryText)
            .font('Helvetica')
            .fontSize(8.5)
            .text(msgText, MARGIN + 16, y + 34, { width: CW - 32 });
        } else {
          let ly = y + 36;
          logsToRender.forEach((evt) => {
            doc
              .fillColor(titleColor)
              .font('Helvetica-Bold')
              .fontSize(8)
              .text(`- ${evt.action_type}`, MARGIN + 18, ly, {
                width: 140,
                lineBreak: false,
              });
            doc
              .fillColor(palette.secondaryText)
              .font('Helvetica')
              .fontSize(8)
              .text(formatDateTime(evt.created_at), MARGIN + 162, ly, {
                width: CW - 180,
                lineBreak: false,
              });
            ly += 16;
          });
          if (hasExtraLogs) {
            doc
              .fillColor(palette.mutedText)
              .font('Helvetica')
              .fontSize(8)
              .text(
                `+ ${violationEvents.length - 8} additional audit event(s) logged in platform audit history.`,
                MARGIN + 18,
                ly,
                { width: CW - 36, lineBreak: false },
              );
          }
        }

        y += proctorH + 14;
      }

      // ================================================================
      // INTERACTIVE QUESTION SUMMARY MATRIX (Bubbly Rows + Click Links)
      // ================================================================
      if (answers.length === 0) {
        ensureSpace(70);
        drawCardFrame(MARGIN, y, CW, 56, 14);
        doc
          .fillColor(palette.secondaryText)
          .font('Helvetica')
          .fontSize(9.5)
          .text(
            'No question responses were recorded for this assessment attempt.',
            MARGIN + 18,
            y + 22,
            { width: CW - 36, align: 'center', lineBreak: false },
          );
        y += 70;
      } else {
        const drawMatrixHeader = (topY: number) => {
          doc
            .fillColor(palette.primaryText)
            .font('Helvetica-Bold')
            .fontSize(11)
            .text('Question Summary Matrix', MARGIN, topY, {
              width: 220,
              lineBreak: false,
            });
          doc
            .fillColor(palette.accentText)
            .font('Helvetica')
            .fontSize(8)
            .text(
              'Click any question pill to jump straight to its full breakdown',
              MARGIN + CW - 280,
              topY + 2,
              { width: 280, align: 'right', lineBreak: false },
            );

          const colBarY = topY + 20;
          doc
            .roundedRect(MARGIN, colBarY, CW, 22, 9)
            .fill(palette.softBg);
          doc
            .fillColor(palette.accentText)
            .font('Helvetica-Bold')
            .fontSize(7.5);
          doc.text('#', MARGIN + 14, colBarY + 7, {
            width: 24,
            lineBreak: false,
          });
          doc.text('QUESTION PREVIEW', MARGIN + 40, colBarY + 7, {
            width: 220,
            lineBreak: false,
          });
          doc.text('LEVEL', MARGIN + 266, colBarY + 7, {
            width: 56,
            lineBreak: false,
          });
          doc.text('TIME', MARGIN + 328, colBarY + 7, {
            width: 36,
            lineBreak: false,
          });
          doc.text('RESULT', MARGIN + 368, colBarY + 7, {
            width: 72,
            lineBreak: false,
          });
          doc.text('MARKS', MARGIN + 444, colBarY + 7, {
            width: 57,
            align: 'right',
            lineBreak: false,
          });
        };

        ensureSpace(74);
        drawMatrixHeader(y);
        y += 47;

        answers.forEach((ans, idx) => {
          const rowH = 24;
          if (y + rowH > FOOTER_SAFE_Y) {
            ensureSpace(rowH + 54);
            drawMatrixHeader(y);
            y += 47;
          }

          drawCardFrame(MARGIN, y, CW, rowH, 10);

          const qPreview = fitSingleLine(
            ans.question?.question_text ?? `Question ${idx + 1}`,
            'Helvetica',
            8.5,
            220,
          );
          const level = ans.question?.declared_difficulty ?? Difficulty.MEDIUM;
          const isSkipped = ans.selected_option_id === null;
          const statusLabel = isSkipped
            ? 'Skipped'
            : ans.is_correct
              ? 'Correct'
              : 'Incorrect';
          const statusColor = isSkipped
            ? palette.skipText
            : ans.is_correct
              ? palette.passText
              : palette.failText;
          const earned = ans.is_correct ? (ans.question?.marks ?? 1) : 0;
          const maxMarks = ans.question?.marks ?? 1;

          doc
            .fillColor(palette.accentText)
            .font('Helvetica-Bold')
            .fontSize(8.5)
            .text(`Q${idx + 1}`, MARGIN + 14, y + 7.5, {
              width: 24,
              lineBreak: false,
            });
          doc
            .fillColor(palette.primaryText)
            .font('Helvetica')
            .fontSize(8.5)
            .text(qPreview, MARGIN + 40, y + 7.5, {
              width: 220,
              lineBreak: false,
            });
          doc
            .fillColor(palette.secondaryText)
            .font('Helvetica')
            .fontSize(8)
            .text(level, MARGIN + 266, y + 8, {
              width: 56,
              lineBreak: false,
            });
          doc.text(`${ans.time_spent_seconds ?? 0}s`, MARGIN + 328, y + 8, {
            width: 36,
            lineBreak: false,
          });
          doc
            .fillColor(statusColor)
            .font('Helvetica-Bold')
            .fontSize(8)
            .text(statusLabel, MARGIN + 368, y + 8, {
              width: 72,
              lineBreak: false,
            });
          doc
            .fillColor(palette.primaryText)
            .font('Helvetica-Bold')
            .fontSize(8)
            .text(`${earned}/${maxMarks} ->`, MARGIN + 444, y + 8, {
              width: 57,
              align: 'right',
              lineBreak: false,
            });

          doc.goTo(MARGIN, y, CW, rowH, `q-${idx + 1}`);
          y += rowH + 4;
        });

        y += 12;

        // ================================================================
        // DETAILED QUESTION-BY-QUESTION BREAKDOWN CARDS
        // ================================================================
        const reviewOutline = doc.outline.addItem(
          'Detailed Question-by-Question Review',
          { expanded: true },
        );

        if (y > FOOTER_SAFE_Y - 190) {
          doc.addPage();
          paintPageCanvas();
          drawContinuationHeader();
          y = CONT_TOP_Y;
        }

        doc
          .fillColor(palette.primaryText)
          .font('Helvetica-Bold')
          .fontSize(13)
          .text('Detailed Question-by-Question Review', MARGIN, y, {
            width: CW - 125,
            lineBreak: false,
          });
        const backW = 108;
        const backH = 20;
        const backX = MARGIN + CW - backW;
        doc.roundedRect(backX, y - 2, backW, backH, 10).fill(palette.softBg);
        doc
          .fillColor(palette.accentText)
          .font('Helvetica-Bold')
          .fontSize(7.5)
          .text('<- Back to Summary', backX, y + 4.5, {
            width: backW,
            align: 'center',
            lineBreak: false,
          });
        doc.goTo(backX, y - 2, backW, backH, 'summary');
        y += 26;

        const maxFreshPageCardH = FOOTER_SAFE_Y - CONT_TOP_Y - 8;

        answers.forEach((ans, idx) => {
          const padX = 16;
          const innerW = CW - padX * 2;
          const qText =
            sanitizePdfText(ans.question?.question_text) || `Question ${idx + 1}`;
          const isSkipped = ans.selected_option_id === null;
          const earned = ans.is_correct ? (ans.question?.marks ?? 1) : 0;
          const maxMarks = ans.question?.marks ?? 1;
          const statusBadgeText = isSkipped
            ? `Skipped (0/${maxMarks})`
            : ans.is_correct
              ? `Correct (+${earned})`
              : `Incorrect (0/${maxMarks})`;

          const sortedOptions = [...(ans.question?.options ?? [])];
          const optionLayouts = sortedOptions.map((opt, optIdx) => {
            const letter = String.fromCharCode(65 + optIdx);
            const optText = sanitizePdfText(opt.option_text) || 'Option';
            const isSelected = ans.selected_option_id === opt.option_id;
            const isCorrectOpt = opt.is_correct === true;
            const tag =
              isSelected && isCorrectOpt
                ? 'Your Answer (OK)'
                : isCorrectOpt
                  ? 'Correct Answer'
                  : isSelected
                    ? 'Your Choice'
                    : '';
            const optTextMaxW = tag ? innerW - 142 : innerW - 44;
            const optTextH = measureText(optText, 'Helvetica', 8.5, optTextMaxW);
            const boxH = Math.max(22, optTextH + 10);
            return {
              letter,
              optText,
              isSelected,
              isCorrectOpt,
              tag,
              optTextMaxW,
              boxH,
            };
          });

          const fallbackSelectedText = sanitizePdfText(
            ans.selected_option?.option_text,
          );
          const hasOptions = optionLayouts.length > 0;
          const optionsBlockH = hasOptions
            ? optionLayouts.reduce((s, o) => s + o.boxH + 5, 0) - 5
            : 24;

          const explRaw = sanitizePdfText(ans.question?.explanation);
          const explText = explRaw ? `Explanation: ${explRaw}` : '';
          const explTextH = explText
            ? measureText(explText, 'Helvetica', 8.5, innerW - 22)
            : 0;
          const explBoxH = explText ? explTextH + 16 : 0;

          const qTextH = measureText(qText, 'Helvetica-Bold', 10, innerW);
          const headerRowH = 26;
          const fullCardH =
            14 +
            headerRowH +
            8 +
            qTextH +
            10 +
            optionsBlockH +
            (explBoxH > 0 ? 10 + explBoxH : 0) +
            14;

          const fitsOnOnePage = fullCardH <= maxFreshPageCardH;
          if (fitsOnOnePage) {
            ensureSpace(fullCardH + 10);
            drawCardFrame(MARGIN, y, CW, fullCardH, 14);
          } else {
            ensureSpace(84);
          }

          const cardTopY = y;
          let cy = cardTopY + 14;
          const innerX = MARGIN + padX;

          reviewOutline.addItem(
            `Q${idx + 1}: ${isSkipped ? 'Skipped' : ans.is_correct ? 'Correct' : 'Incorrect'}`,
          );

          // Card Header Row Pills + Destination Target on Q{idx+1} pill
          let px = innerX;
          px +=
            drawBadgePill(
              px,
              cy,
              `Q${idx + 1}`,
              palette.softBg,
              palette.accentText,
              { fontSize: 8, padX: 9, height: 18, destination: `q-${idx + 1}` },
            ) + 6;

          const diff = ans.question?.declared_difficulty ?? Difficulty.MEDIUM;
          const diffColors =
            diff === Difficulty.EASY
              ? { bg: palette.passBg, fg: palette.passText }
              : diff === Difficulty.HARD
                ? { bg: palette.failBg, fg: palette.failText }
                : { bg: palette.warnBg, fg: palette.warnText };
          px +=
            drawBadgePill(px, cy, diff, diffColors.bg, diffColors.fg, {
              fontSize: 7.5,
              padX: 8,
              height: 18,
            }) + 6;

          drawBadgePill(
            px,
            cy,
            `${ans.time_spent_seconds ?? 0}s`,
            palette.softAltBg,
            palette.secondaryText,
            { fontSize: 7.5, padX: 8, height: 18 },
          );

          const stColors = isSkipped
            ? { bg: palette.skipBg, fg: palette.skipText }
            : ans.is_correct
              ? { bg: palette.passBg, fg: palette.passText }
              : { bg: palette.failBg, fg: palette.failText };
          doc.font('Helvetica-Bold').fontSize(8);
          const stW = Math.ceil(doc.widthOfString(statusBadgeText)) + 18;
          drawBadgePill(
            MARGIN + CW - padX - stW,
            cy,
            statusBadgeText,
            stColors.bg,
            stColors.fg,
            { fontSize: 8, padX: 9, height: 18 },
          );

          cy += headerRowH + 6;

          if (!fitsOnOnePage && cy + qTextH > FOOTER_SAFE_Y) {
            y = FOOTER_SAFE_Y + 1;
            ensureSpace(qTextH + 20);
            cy = y;
          }
          doc
            .fillColor(palette.primaryText)
            .font('Helvetica-Bold')
            .fontSize(10)
            .text(qText, innerX, cy, { width: innerW, lineGap: 1.5 });
          cy += qTextH + 10;

          if (hasOptions) {
            optionLayouts.forEach((opt) => {
              if (!fitsOnOnePage && cy + opt.boxH > FOOTER_SAFE_Y) {
                y = FOOTER_SAFE_Y + 1;
                ensureSpace(opt.boxH + 16);
                cy = y;
              }
              const optBg = opt.isCorrectOpt
                ? palette.passBg
                : opt.isSelected
                  ? palette.failBg
                  : palette.softAltBg;
              const optBorder = opt.isCorrectOpt
                ? palette.passBorder
                : opt.isSelected
                  ? palette.failBorder
                  : palette.divider;
              const letterBg = opt.isCorrectOpt
                ? palette.passText
                : opt.isSelected
                  ? palette.failText
                  : palette.cardBg;
              const letterFg =
                opt.isCorrectOpt || opt.isSelected
                  ? '#FFFFFF'
                  : palette.secondaryText;

              doc
                .roundedRect(innerX, cy, innerW, opt.boxH, 9)
                .fillAndStroke(optBg, optBorder);

              doc
                .circle(innerX + 14, cy + opt.boxH / 2, 8)
                .fill(letterBg);
              doc
                .fillColor(letterFg)
                .font('Helvetica-Bold')
                .fontSize(7.5)
                .text(opt.letter, innerX + 6, cy + opt.boxH / 2 - 4, {
                  width: 16,
                  align: 'center',
                  lineBreak: false,
                });

              doc
                .fillColor(palette.primaryText)
                .font(
                  opt.isCorrectOpt || opt.isSelected
                    ? 'Helvetica-Bold'
                    : 'Helvetica',
                )
                .fontSize(8.5)
                .text(opt.optText, innerX + 30, cy + 5.5, {
                  width: opt.optTextMaxW,
                  lineGap: 1.2,
                });

              if (opt.tag) {
                doc
                  .fillColor(
                    opt.isCorrectOpt ? palette.passText : palette.failText,
                  )
                  .font('Helvetica-Bold')
                  .fontSize(7.2)
                  .text(opt.tag, innerX + innerW - 106, cy + opt.boxH / 2 - 3.5, {
                    width: 96,
                    align: 'right',
                    lineBreak: false,
                  });
              }

              cy += opt.boxH + 5;
            });
          } else {
            const summaryLine = fallbackSelectedText
              ? `Your Selection: ${fallbackSelectedText}`
              : isSkipped
                ? 'Status: Question Skipped'
                : `Result: ${statusBadgeText}`;
            doc
              .roundedRect(innerX, cy, innerW, 24, 9)
              .fill(palette.softAltBg);
            doc
              .fillColor(palette.secondaryText)
              .font('Helvetica')
              .fontSize(8.5)
              .text(summaryLine, innerX + 12, cy + 7.5, {
                width: innerW - 24,
                lineBreak: false,
              });
            cy += 29;
          }

          if (explText) {
            cy += 5;
            if (!fitsOnOnePage && cy + explBoxH > FOOTER_SAFE_Y) {
              y = FOOTER_SAFE_Y + 1;
              ensureSpace(explBoxH + 16);
              cy = y;
            }
            doc
              .roundedRect(innerX, cy, innerW, explBoxH, 10)
              .fill(palette.softBg);
            doc
              .fillColor(palette.accentText)
              .font('Helvetica-Bold')
              .fontSize(8.5)
              .text('Explanation: ', innerX + 11, cy + 8, {
                width: innerW - 22,
                continued: true,
                lineGap: 1.3,
              })
              .fillColor(palette.primaryText)
              .font('Helvetica')
              .text(explRaw, { lineGap: 1.3 });
          }

          y = fitsOnOnePage ? cardTopY + fullCardH + 10 : cy + explBoxH + 14;
        });
      }

      // ================================================================
      // UNIFIED PAGE FOOTERS ACROSS ALL BUFFERED PAGES
      // ================================================================
      const pageRange = doc.bufferedPageRange();
      const generatedAt = formatDateTime(new Date());
      for (let i = 0; i < pageRange.count; i++) {
        doc.switchToPage(pageRange.start + i);
        const lineY = PAGE_H - 42;
        const textY = PAGE_H - 33;
        doc
          .moveTo(MARGIN, lineY)
          .lineTo(MARGIN + CW, lineY)
          .strokeColor(palette.divider)
          .lineWidth(0.75)
          .stroke();

        doc
          .fillColor(palette.mutedText)
          .font('Helvetica')
          .fontSize(8)
          .text(
            `Quizora Assessment Engine  |  Generated ${generatedAt}`,
            MARGIN,
            textY,
            { width: CW - 90, lineBreak: false },
          );
        doc.text(
          `Page ${i + 1} of ${pageRange.count}`,
          MARGIN + CW - 85,
          textY,
          {
            width: 85,
            align: 'right',
            lineBreak: false,
          },
        );
      }

      doc.flushPages();
      doc.end();
    });
  }
}
