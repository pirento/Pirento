// Pirento AI's home: the ready-made tools in each product (AI_TOOLS_FOR), one product at a time.
import {useState} from 'react';
import {getProduct} from '@pirento/shared';
import {chip} from '../../../components/ui/chip';
import {Section, SectionHeader} from '../../../components/ui/Heading';
import {AI_TOOLS, AI_TOOLS_FOR} from '../../../data/aiTools';
import {productHome} from '../../../data/site';

const copy = productHome.aiTools;
const nameOf = (key) => (key === 'ecosystem' ? copy.ecosystem : (getProduct(key)?.name ?? key));

export function AiTools({n}) {
  const keys = Object.keys(AI_TOOLS_FOR);
  const [at, setAt] = useState(keys[0]);
  return (
    <Section id="tools">
      <SectionHeader n={n} label={copy.label} title={copy.title} intro={copy.intro} />
      <div className="mt-12 flex flex-wrap gap-2" role="group" aria-label={copy.label}>
        {keys.map((k) => (
          <button key={k} type="button" aria-pressed={k === at} onClick={() => setAt(k)} className={chip(k === at)}>
            {nameOf(k)}
            <span className="ml-2 tabular-nums opacity-60">{AI_TOOLS_FOR[k].length}</span>
          </button>
        ))}
      </div>
      <ul className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {AI_TOOLS_FOR[at].map(([id]) => (
          <li key={id} className="rounded-[22px] border border-rule bg-paper p-8">
            <h3 className="text-xl">{AI_TOOLS[id].title}</h3>
            <p className="mt-3 leading-relaxed text-muted">{AI_TOOLS[id].intro}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}
