import React, { useState } from 'react';
import { CheckCircle2, Clock, Plus, Save, Trash2, X } from 'lucide-react';
import { Question, QuestionType } from '../../types/database';

export interface InlineQuestionSavePayload {
  question_id: string;
  question_type: QuestionType;
  prompt: string;
  image_url: string | null;
  explanation: string;
  time_limit_seconds: number;
  base_points: number;
  speed_bonus_max: number;
  sort_order: number;
  choices: Array<{
    choice_label: string;
    choice_text: string;
    is_correct: boolean;
    sort_order: number;
  }>;
}

interface InlineQuestionEditorCardProps {
  question: Question;
  index: number;
  saving: boolean;
  onSave: (payload: InlineQuestionSavePayload) => Promise<void>;
  onCancel: () => void;
}

const CHOICE_LABELS = ['A', 'B', 'C', 'D', 'E', 'F'];
const TIME_PRESETS = [15, 20, 30, 45, 60, 90, 120];

export const InlineQuestionEditorCard: React.FC<InlineQuestionEditorCardProps> = ({
  question,
  index,
  saving,
  onSave,
  onCancel,
}) => {
  const sortedChoices = (question.answer_choices ?? [])
    .slice()
    .sort((a, b) => a.sort_order - b.sort_order);

  const [questionType, setQuestionType] = useState<QuestionType>(question.question_type);
  const [prompt, setPrompt] = useState(question.prompt);
  const [explanation, setExplanation] = useState(question.explanation || '');
  const [timeLimit, setTimeLimit] = useState(question.time_limit_seconds || 20);
  const [choices, setChoices] = useState<
    Array<{ choice_label: string; choice_text: string; is_correct: boolean }>
  >(() =>
    sortedChoices.length > 0
      ? sortedChoices.map((ch) => ({
          choice_label: ch.choice_label,
          choice_text: ch.choice_text,
          is_correct: Boolean(ch.is_correct),
        }))
      : [
          { choice_label: 'A', choice_text: '', is_correct: true },
          { choice_label: 'B', choice_text: '', is_correct: false },
          { choice_label: 'C', choice_text: '', is_correct: false },
          { choice_label: 'D', choice_text: '', is_correct: false },
        ]
  );
  const [localError, setLocalError] = useState<string | null>(null);

  const handleTypeSwitch = (nextType: QuestionType) => {
    setQuestionType(nextType);
    if (nextType === 'true_false') {
      setChoices([
        { choice_label: 'T', choice_text: 'ถูก (True)', is_correct: true },
        { choice_label: 'F', choice_text: 'ผิด (False)', is_correct: false },
      ]);
    } else if (nextType === 'text_quiz') {
      const currentCorrect = choices.find((c) => c.is_correct)?.choice_text || '';
      setChoices([{ choice_label: 'ANS', choice_text: currentCorrect, is_correct: true }]);
    } else if (choices.length < 2) {
      setChoices([
        { choice_label: 'A', choice_text: choices[0]?.choice_text || '', is_correct: true },
        { choice_label: 'B', choice_text: '', is_correct: false },
        { choice_label: 'C', choice_text: '', is_correct: false },
        { choice_label: 'D', choice_text: '', is_correct: false },
      ]);
    }
  };

  const handleAddChoice = () => {
    if (choices.length >= CHOICE_LABELS.length) return;
    const nextLabel = CHOICE_LABELS[choices.length] || String(choices.length + 1);
    setChoices((prev) => [
      ...prev,
      { choice_label: nextLabel, choice_text: '', is_correct: false },
    ]);
  };

  const handleRemoveChoice = (removeIdx: number) => {
    if (choices.length <= 2) return;
    setChoices((prev) => {
      const next = prev
        .filter((_, idx) => idx !== removeIdx)
        .map((item, idx) => ({
          ...item,
          choice_label: CHOICE_LABELS[idx] || item.choice_label,
        }));
      if (!next.some((item) => item.is_correct) && next.length > 0) {
        next[0].is_correct = true;
      }
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    if (!prompt.trim()) {
      setLocalError('กรุณากรอกโจทย์คำถาม');
      return;
    }
    if (!choices.some((c) => c.is_correct)) {
      setLocalError('กรุณาเลือกคำตอบที่ถูกต้องอย่างน้อย 1 ข้อ');
      return;
    }
    if (choices.some((c) => !c.choice_text.trim())) {
      setLocalError('กรุณากรอกข้อความให้ครบทุกตัวเลือก');
      return;
    }

    await onSave({
      question_id: question.id,
      question_type: questionType,
      prompt: prompt.trim(),
      image_url: question.image_url,
      explanation: explanation.trim(),
      time_limit_seconds: Math.max(5, Math.min(300, Number(timeLimit) || 20)),
      base_points: question.base_points,
      speed_bonus_max: question.speed_bonus_max,
      sort_order: question.sort_order,
      choices: choices.map((c, idx) => ({
        choice_label: c.choice_label,
        choice_text: c.choice_text.trim(),
        is_correct: c.is_correct,
        sort_order: idx,
      })),
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      onKeyDown={(e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
          e.preventDefault();
          void handleSubmit(e as unknown as React.FormEvent);
        }
      }}
      className="p-4 sm:p-5 rounded-2xl bg-amber-50 border-3 border-slate-900 shadow-block-sm space-y-4"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-slate-900/15 pb-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2.5 py-1 rounded-xl bg-kw-yellow border-2 border-slate-900 text-xs font-extrabold">
            ✏️ กำลังแก้ไขข้อที่ {index + 1}
          </span>
          <div className="flex flex-wrap gap-1">
            {(
              [
                { type: 'multiple_choice', label: 'ปรนัย' },
                { type: 'true_false', label: 'ถูก/ผิด' },
                { type: 'text_quiz', label: 'พิมพ์คำตอบ' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.type}
                type="button"
                onClick={() => handleTypeSwitch(opt.type)}
                className={`px-2 py-0.5 rounded-lg border border-slate-900 text-[11px] font-bold transition ${
                  questionType === opt.type ||
                  (questionType === 'image_quiz' && opt.type === 'multiple_choice')
                    ? 'bg-kw-blue text-white'
                    : 'bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border-2 border-slate-900 bg-white hover:bg-slate-100 text-xs font-bold"
        >
          <X className="w-3.5 h-3.5" /> ปิด
        </button>
      </div>

      {/* Prompt */}
      <div>
        <label className="block text-xs font-extrabold text-slate-800 mb-1">โจทย์คำถาม</label>
        <textarea
          rows={2}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="พิมพ์โจทย์คำถาม..."
          className="w-full rounded-xl border-2 border-slate-900 bg-white p-2.5 text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-kw-blue"
          required
          autoFocus
        />
      </div>

      {/* Choices */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="block text-xs font-extrabold text-slate-800">
            ตัวเลือกคำตอบ{' '}
            <span className="text-emerald-700 font-bold">
              (คลิกปุ่มตัวอักษรด้านหน้าเพื่อเลือกเฉลยที่ถูก)
            </span>
          </label>
          {questionType !== 'true_false' &&
            questionType !== 'text_quiz' &&
            choices.length < CHOICE_LABELS.length && (
              <button
                type="button"
                onClick={handleAddChoice}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border-2 border-slate-900 bg-white hover:bg-sky-100 text-[11px] font-extrabold"
              >
                <Plus className="w-3.5 h-3.5" /> เพิ่มตัวเลือก
              </button>
            )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {choices.map((ch, cIdx) => (
            <div
              key={`${cIdx}_${ch.choice_label}`}
              className={`p-2.5 rounded-2xl border-2 border-slate-900 flex items-center gap-2 transition ${
                ch.is_correct ? 'bg-emerald-100 ring-2 ring-emerald-500/40' : 'bg-white'
              }`}
            >
              <button
                type="button"
                onClick={() =>
                  setChoices((prev) =>
                    prev.map((item, i) => ({
                      ...item,
                      is_correct: i === cIdx,
                    }))
                  )
                }
                className={`w-9 h-9 rounded-xl border-2 border-slate-900 font-game font-extrabold text-xs flex items-center justify-center shrink-0 transition cursor-pointer ${
                  ch.is_correct
                    ? 'bg-kw-green text-white shadow-sm'
                    : 'bg-slate-200 text-slate-700 hover:bg-emerald-200'
                }`}
                title="คลิกเพื่อตั้งเป็นเฉลยที่ถูก"
              >
                {ch.choice_label}
              </button>

              <input
                type="text"
                value={ch.choice_text}
                onChange={(e) =>
                  setChoices((prev) =>
                    prev.map((item, i) =>
                      i === cIdx ? { ...item, choice_text: e.target.value } : item
                    )
                  )
                }
                placeholder={`ข้อความตัวเลือก ${ch.choice_label}`}
                className="w-full min-w-0 bg-transparent text-sm font-bold text-slate-900 focus:outline-none"
                required
              />

              {ch.is_correct ? (
                <span className="shrink-0 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-lg bg-emerald-700 text-white text-[10px] font-extrabold">
                  <CheckCircle2 className="w-3 h-3" /> ถูก
                </span>
              ) : (
                questionType !== 'true_false' &&
                questionType !== 'text_quiz' &&
                choices.length > 2 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveChoice(cIdx)}
                    className="shrink-0 p-1 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                    title="ลบตัวเลือกนี้"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Time Limit + Explanation */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-6 space-y-1">
          <label className="flex items-center gap-1 text-xs font-extrabold text-slate-800">
            <Clock className="w-3.5 h-3.5" /> เวลาต่อข้อ (วินาที)
          </label>
          <div className="flex flex-wrap items-center gap-1.5">
            <input
              type="number"
              min={5}
              max={300}
              value={timeLimit}
              onChange={(e) => setTimeLimit(Number(e.target.value))}
              className="w-20 rounded-xl border-2 border-slate-900 bg-white px-2.5 py-1.5 text-xs font-extrabold text-center"
            />
            {TIME_PRESETS.map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => setTimeLimit(sec)}
                className={`px-2 py-1 rounded-lg border border-slate-900 text-[11px] font-bold ${
                  timeLimit === sec ? 'bg-kw-yellow text-slate-900' : 'bg-white text-slate-700'
                }`}
              >
                {sec}s
              </button>
            ))}
          </div>
        </div>

        <div className="md:col-span-6 space-y-1">
          <label className="block text-xs font-extrabold text-slate-800">
            คำอธิบายเฉลย (ถ้ามี)
          </label>
          <input
            type="text"
            value={explanation}
            onChange={(e) => setExplanation(e.target.value)}
            placeholder="อธิบายเหตุผลของคำตอบที่ถูก..."
            className="w-full rounded-xl border-2 border-slate-900 bg-white px-3 py-1.5 text-xs font-semibold"
          />
        </div>
      </div>

      {localError && (
        <div className="p-2.5 rounded-xl bg-red-100 border-2 border-red-600 text-red-900 text-xs font-bold">
          {localError}
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <span className="text-[11px] font-bold text-slate-500">
          เคล็ดลับ: กด Ctrl + Enter เพื่อบันทึกทันที
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="px-4 py-2 rounded-xl border-2 border-slate-900 bg-white hover:bg-slate-100 text-xs font-extrabold"
          >
            ยกเลิก
          </button>
          <button
            type="submit"
            disabled={saving}
            className="btn-game-green text-xs py-2 px-5 inline-flex items-center gap-1.5"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'กำลังบันทึก...' : 'บันทึกการแก้ไขข้อนี้'}</span>
          </button>
        </div>
      </div>
    </form>
  );
};
