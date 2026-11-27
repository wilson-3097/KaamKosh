// The app's own parts, drawn to docs/kaamkosh_design_system.md and the canvas. Import from "@/components/kk".

/** Avatar({ name, size: 48|40|36|32, tone: "ink"|"sunken" }): a round mark with the name's first letter. */
export { Avatar } from "./Avatar.jsx";
/** BackButton({ to | onClick, label }): the round 48px back button of a pushed page. */
export { BackButton } from "./BackButton.jsx";
/**
 * BarFrame({ line, children }): the strip pinned under a phone screen.
 * BottomBar({ onType, onSpeak }): the two 64px pills, Type and Speak.
 * TextBar({ value, onChange(text), onSubmit(text), autoFocus, note, withSpeak, onSpeak, busy }):
 * the growing text box with the round send button (and the Speak pill on the web).
 */
export { BarFrame, BottomBar, TextBar } from "./Bars.jsx";
/**
 * Button({ variant: "ink"|"outline"|"voice"|"ok", size: "main"|"small"|"pill", icon, iconSize,
 * iconAfter, full, as, className, ...props }): every button in the app.
 */
export { Button } from "./Button.jsx";
/**
 * Card({ className }): the white bordered card. CardRow({ as, selected, saved }): a row with a
 * divider. DayLabel: the grey label above a card. Inset({ rows }): the paper box inside a sheet.
 * OptionList: a bordered box of rows to tap. OptionRow({ as }): one 56px answer to tap.
 * Note({ icon, iconSize }): the sunken note with an icon and a sentence.
 */
export { Card, CardRow, DayLabel, Inset, Note, OptionList, OptionRow } from "./Card.jsx";
/** cn(...classes): join class names, knowing the theme's own sizes. */
export { cn } from "./cn.js";
/**
 * Field({ label, hint, big, ...inputProps }): the text input. FieldLabel({ htmlFor }).
 * PhoneField({ value, onChange(digits), label, hint }): +91 and ten digits.
 * OtpBoxes({ value, onChange(digits), onComplete(digits), length, error, autoFocus }): masked boxes.
 */
export { Field, FieldLabel, OtpBoxes, PhoneField } from "./Field.jsx";
/**
 * AppMark({ size }): the voice-blue tile with the mic. ThinkingRing({ size }): the turning ring.
 * PaidCheck, DoubtCircle, SavedTick({ size }): the canvas's own icons. StopSquare: the Stop glyph.
 */
export { AppMark, DoubtCircle, PaidCheck, SavedTick, StopSquare, ThinkingRing } from "./icons.jsx";
/**
 * Sheet({ open, onClose, labelledBy, title }): the phone's bottom sheet (modal).
 * Popup({ open, onClose, labelledBy, className }): the web's pop-up card (not modal).
 * Surface({ open, onClose, labelledBy, title }): Sheet on the phone, Popup on the web.
 * SheetHead({ badge, title, line, onStopVoice, speaking, id }): badge + heading or sentence.
 * Badge({ kind }): the 48px round badge alone. SheetBody: the 16px gap. SheetActions: the buttons.
 */
export { Badge, Popup, Sheet, SheetActions, SheetBody, SheetHead, Surface } from "./Sheet.jsx";
/** Skeleton({ className }): one pulsing block. ListSkeleton({ rows }): a card of placeholder rows. */
export { ListSkeleton, Skeleton } from "./Skeleton.jsx";
/**
 * StatusMark({ kind, label }): a status with its icon and word. Kinds: paid, pending, new,
 * in_progress, waiting_parts, completed, late, estimate, confirmed, self, employer.
 * Mark({ tone: "ok"|"wait"|"late"|"plain", icon }): the bare mark, for hints and job numbers.
 */
export { Mark, StatusMark } from "./StatusMark.jsx";
/** Tile({ count, label, icon, tone: "ink"|"late"|"wait"|"ok", wide, as }) and the TileGrid it sits in. */
export { Tile, TileGrid } from "./Tile.jsx";
/** useWide(): true at 1024px and wider, the web layout. */
export { useWide } from "./useWide.js";
/** Waveform({ levels }): the 38 listening bars. HintMarks(): Who, What, How much. WAVE_HEIGHTS: the still bars. */
export { HintMarks, WAVE_HEIGHTS, Waveform } from "./Voice.jsx";
