// The site settings a superadmin can change without a deploy (banner, paused checkouts, kill switches). One document, _id 'site'.
import mongoose from 'mongoose';
import {cached, forgetOnWrite} from '@pirento/shared/server';

const schema = new mongoose.Schema({
  _id: {type: String, default: 'site'},
  banner: {
    _id: false,
    on: {type: Boolean, default: false},
    text: {type: String, default: '', maxlength: 160},
    link: {type: String, default: '', maxlength: 200}, // a path on this site, e.g. /legal
  },
  paused: {type: [String], default: []}, // product slugs whose checkout is closed for now
  stopped: {type: [String], default: []}, // KILL_SWITCHES ids a superadmin stopped
  // ROLLOUTS a superadmin narrowed: off, the team only, a share of people (percent) or all.
  rollouts: {type: [{_id: false, id: String, mode: String, percent: Number}], default: []},
  // Launch checklist sign-offs a superadmin ticked (LAUNCH_TICKS ids): who, when, and what they hold.
  // The grievance officer the /grievance page names (IT Rules, Consumer Protection (E-Commerce) Rules): set here,
  // never written into code.
  officer: {_id: false, name: String, title: String, email: String, phone: String},
  launch: {type: [{_id: false, id: String, by: String, at: Date, note: String}], default: []},
});
forgetOnWrite(schema, 'catalog:settings');
export const Settings = mongoose.model('Settings', schema);

// Every page shows the banner, so this is cached; saving the settings forgets it.
export const readSettings = () =>
  cached(
    'catalog:settings',
    60,
    async () =>
      (await Settings.findById('site').lean()) ?? {
        banner: {on: false, text: '', link: ''},
        paused: [],
        stopped: [],
        rollouts: [],
      },
  );
