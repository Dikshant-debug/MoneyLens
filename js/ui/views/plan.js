"use strict";
/* Plan tab: a sub-tab container. Each sub-view registers itself in PLAN_VIEWS (see plan_*.js). */
VIEWS.plan = () => {
  if (!PLAN_VIEWS[ui.plan]) ui.plan = "budgets";
  return subTabs("plan", PLAN_VIEWS, ui.plan) + PLAN_VIEWS[ui.plan].render();
};
