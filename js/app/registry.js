"use strict";
/* Registries that feature modules plug into, so no file needs to know about every other file.
   A      data-act="name"  -> click handlers          A.name(el, event)
   VIEWS  tab key          -> function returning the tab's HTML
   FORMS  data-form="kind" -> submit handlers          FORMS.kind(fields, event, formEl)
   CHANGE_HANDLERS / INPUT_HANDLERS: fn(target, event) -> true when handled
   AFTER_RENDER: functions run after every render() (charts that need the DOM, etc.) */
const A = {};
const VIEWS = {};
const FORMS = {};
const CHANGE_HANDLERS = [];
const INPUT_HANDLERS = [];
const AFTER_RENDER = [];
/* Sub-tab and card registries: {key: {label, order, render}} / arrays of {order, render}. */
const PLAN_VIEWS = {}; // Plan tab sub-views
const INS_VIEWS = {}; // Insights tab sub-views
const HOME_CARDS = []; // extra blocks on Home, below the hero
const DATA_CARDS = []; // cards on the Data tab
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
