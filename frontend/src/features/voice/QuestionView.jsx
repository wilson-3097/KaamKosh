import { Button, CardRow, OptionList, SheetActions, SheetBody, SheetHead } from "@/components/kk";
import { usePick, useT } from "@/i18n/index.jsx";
import { JobChoiceRow } from "./JobChoiceRow.jsx";
import { TITLE_ID, useHeadVoice } from "./shared.js";
import { useVoice } from "./VoiceProvider.jsx";

/**
 * The app asks back. "Which job?" (G2, W13): the jobs as rows, a tap is the answer, no buttons.
 * Yes or no (G3, G4): the question as a sentence, No closes, Yes sends the first choice.
 */
export function QuestionView({ response }) {
  const { choose, dismiss } = useVoice();
  const t = useT();
  const pick = usePick();
  const head = useHeadVoice();

  const card = response.card;
  const choices = card.choices ?? [];
  const question = pick.line(response.reply);

  if (card.form === "yes_no") {
    return (
      <>
        <SheetHead badge="doubt" line={question} id={TITLE_ID} {...head} />
        <SheetActions>
          <Button variant="outline" onClick={dismiss}>
            {t("action.no")}
          </Button>
          <Button onClick={() => choose(choices[0])}>{t("action.yes")}</Button>
        </SheetActions>
      </>
    );
  }

  return (
    <>
      <SheetHead badge="doubt" title={question} id={TITLE_ID} {...head} />
      <SheetBody>
        <OptionList>
          {choices.map((choice, index) =>
            choice.job ? (
              <JobChoiceRow
                key={choice.job_id ?? index}
                job={choice.job}
                onClick={() => choose(choice)}
              />
            ) : (
              <CardRow
                as="button"
                key={choice.job_id ?? index}
                onClick={() => choose(choice)}
                className="min-h-[56px] items-center text-strong font-semibold"
              >
                {pick.line(choice.title_t ?? choice.title)}
              </CardRow>
            ),
          )}
        </OptionList>
      </SheetBody>
    </>
  );
}
