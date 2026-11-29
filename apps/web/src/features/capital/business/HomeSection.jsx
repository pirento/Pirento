// Pirento Capital's home: the card for businesses, drawn like Pirento Foundation's panel, leading to Pirento Capital
// for Business's own page (the dashboard login and the request form are there).
import {BadgeCheck, Gauge, ReceiptIndianRupee} from 'lucide-react';
import {PANEL_COLOURS} from '@pirento/shared';
import {Section} from '../../../components/ui/Heading';
import {capitalBusiness} from '../../../data/site';
import {BrandPanel} from '../../about/BrandPanel';

const copy = capitalBusiness.public;
const ICONS = {risk: Gauge, paid: ReceiptIndianRupee, id: BadgeCheck};
const KINDS = ['risk', 'paid', 'id'];

export function CapitalBusinessSection({n}) {
  return (
    <Section id="business">
      <BrandPanel
        colours={PANEL_COLOURS.capitalBusiness}
        n={n}
        name={capitalBusiness.dashboard.title}
        side={copy.panel.side}
        title={copy.panel.title}
        body={copy.home.intro}
        link={{to: '/capital/business', label: copy.panel.link}}
        items={copy.gets.items.map((g, i) => ({icon: KINDS[i], title: g.title, body: g.body}))}
        icons={ICONS}
        note={copy.panel.note}
      />
    </Section>
  );
}
