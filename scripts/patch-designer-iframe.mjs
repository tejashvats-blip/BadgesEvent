import fs from 'fs';

const p = new URL('../page-objects/BadgeDesignerPage.ts', import.meta.url);
let s = fs.readFileSync(p, 'utf8');

if (!s.includes('./badgesAppHost')) {
  s = s.replace(
    "import { expect, Locator, Page } from '@playwright/test';",
    `import { expect, Locator, Page } from '@playwright/test';
import {
  badgesInteractiveRoot,
  evaluateInBadgesApp,
  expectBadgesAppUrl,
  navigateBadgesAppPath,
  reloadBadgesApp,
  type BadgesInteractiveRoot,
} from './badgesAppHost';`
  );
}

if (!s.includes('private get r():')) {
  s = s.replace(
    'readonly page: Page;\n  readonly backLink',
    `readonly page: Page;

  private get r(): BadgesInteractiveRoot {
    return badgesInteractiveRoot(this.page);
  }

  readonly backLink`
  );
}

const skip =
  /this\.page\.(keyboard|mouse|goto|url|waitForEvent|setViewportSize|waitForLoadState|context|frames|route|on|off|evaluate|reload|waitForTimeout)/;

const lines = s.split('\n');
const out = lines.map((line) => {
  if (skip.test(line)) return line;
  return line.replace(/this\.page\.getBy/g, 'this.r.getBy').replace(/this\.page\.locator/g, 'this.r.locator');
});
s = out.join('\n');

s = s.replace(
  /this\.backLink = page\.getByRole/g,
  'this.backLink = this.r.getByRole'
);
s = s.replace(
  /this\.templateNameField = page\.getByRole/g,
  'this.templateNameField = this.r.getByRole'
);
s = s.replace(/this\.savedStatus = page\.getByText/g, 'this.savedStatus = this.r.getByText');
s = s.replace(/this\.printPreviewButton = page\.getByRole/g, 'this.printPreviewButton = this.r.getByRole');
s = s.replace(/this\.editButton = page\.getByRole/g, 'this.editButton = this.r.getByRole');
s = s.replace(/this\.addFreeTextButton = page\.getByRole/g, 'this.addFreeTextButton = this.r.getByRole');
s = s.replace(/this\.onTheBadgeCard = page\.getByRole/g, 'this.onTheBadgeCard = this.r.getByRole');

fs.writeFileSync(p, s);
console.log('BadgeDesignerPage patched for iframe root');
