import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { DialogTrigger } from 'react-aria-components';
import { Box } from './parts/Box.jsx';
import { Button, RowButton } from './parts/Button.jsx';
import { Choice } from './parts/Choice.jsx';
import { Fold } from './parts/Fold.jsx';
import { Messages, say } from './parts/Message.jsx';
import { Section } from './parts/Section.jsx';
import { Select } from './parts/Select.jsx';
import { Switch } from './parts/Switch.jsx';
import { TickList } from './parts/TickList.jsx';
import { EzWeight } from './EzWeight.jsx';
import { UsualLift } from './UsualLift.jsx';
import { DAYS, DURING, firstPlan, GOALS, KIT, kitFrom, nextWorkout, RESTS, usePlan } from './plan.js';

const DAY_CARDS = DAYS.map((d) => ({
  value: String(d.value),
  title: d.title,
  lines: [d.body[0].toUpperCase() + d.body.slice(1), `${d.minutes} min`],
}));

function filledIn(usual) {
  const count = Object.keys(usual).length;
  if (count === 0) return 'No lifts filled in yet';
  return `${count} ${count === 1 ? 'lift' : 'lifts'} filled in`;
}

function PlanSettings() {
  const { plan, version, change, replace } = usePlan();
  const [kitOpen, setKitOpen] = useState(false);
  const next = nextWorkout(plan);
  const ticked = KIT.filter((k) => plan.kit[k.value]).map((k) => k.value);

  function startOver() {
    const before = { plan, kitOpen };
    replace(firstPlan());
    setKitOpen(false);
    say('Plan started over', {
      seconds: 15,
      action: {
        label: 'Undo',
        onPress: () => {
          replace(before.plan);
          setKitOpen(before.kitOpen);
          say('Your plan is back');
        },
      },
    });
  }

  return (
    <>
      <main className="page">
        <h1>Plan settings</h1>
        <div className="next-bar">
          <p className="next" role="status" aria-atomic="true">
            Next workout: <strong>{next.body}</strong>, about <strong>{`${next.minutes} min`}</strong>,{' '}
            <strong>{`${next.sets} sets`}</strong>
          </p>
        </div>

        <div className="columns">
          <div className="column">
            <Section title="Days a week">
              {(id) => (
                <Choice
                  aria-labelledby={id}
                  options={DAY_CARDS}
                  value={String(plan.days)}
                  onChange={(days) => change({ days: Number(days) })}
                />
              )}
            </Section>

            <Section title="Goal">
              {(id) => (
                <Choice aria-labelledby={id} options={GOALS} value={plan.goal} onChange={(goal) => change({ goal })} />
              )}
            </Section>

            <Section title="During a workout">
              {(id) => (
                <div role="group" aria-labelledby={id} className="switches">
                  {DURING.map(({ key, title, hint }) => (
                    <Switch
                      key={key}
                      title={title}
                      hint={hint}
                      isSelected={plan[key]}
                      onChange={(on) => change({ [key]: on })}
                    />
                  ))}
                </div>
              )}
            </Section>
          </div>

          <div className="column">
            <Section title="Rest between sets" inline>
              {(id) => (
                <Select
                  aria-labelledby={id}
                  options={RESTS}
                  value={String(plan.rest)}
                  onChange={(rest) => change({ rest: Number(rest) })}
                />
              )}
            </Section>

            <Fold
              title="Equipment"
              line={`${ticked.length === KIT.length ? `All ${KIT.length}` : `${ticked.length} of ${KIT.length}`} ticked`}
              isExpanded={kitOpen}
              onExpandedChange={setKitOpen}
            >
              <TickList
                aria-label="Equipment you have"
                options={KIT}
                value={ticked}
                onChange={(values) => change({ kit: kitFrom(values) })}
              />
              <EzWeight key={version} value={plan.ezLb} onKeep={(ezLb) => change({ ezLb })} />
            </Fold>

            <DialogTrigger>
              <RowButton title="What you usually lift" line={filledIn(plan.usual)} />
              <Box title="What you usually lift" line="One lift at a time. Open this again to add the next.">
                {(close) => (
                  <UsualLift
                    usual={plan.usual}
                    onCancel={close}
                    onSave={(lift, lb) => {
                      change({ usual: { ...plan.usual, [lift]: lb } });
                      close();
                    }}
                  />
                )}
              </Box>
            </DialogTrigger>

            <DialogTrigger>
              <Button look="danger">Start the plan over</Button>
              <Box
                asks
                title="Start the plan over?"
                line="Every setting goes back to how it was at first, and the lifts you filled in are cleared."
              >
                {(close) => (
                  <div className="actions">
                    <Button autoFocus onPress={close}>
                      Keep my plan
                    </Button>
                    <Button
                      look="bad"
                      onPress={() => {
                        close();
                        startOver();
                      }}
                    >
                      Start over
                    </Button>
                  </div>
                )}
              </Box>
            </DialogTrigger>
          </div>
        </div>
      </main>
      <Messages />
    </>
  );
}

createRoot(document.getElementById('root')).render(<PlanSettings />);
