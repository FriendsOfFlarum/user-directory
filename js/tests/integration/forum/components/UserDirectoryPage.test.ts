import bootstrapForum from '@flarum/jest-config/src/bootstrap/forum';
import app from 'flarum/forum/app';
import { extend } from 'flarum/common/extend';
import Button from 'flarum/common/components/Button';
import mq from 'mithril-query';
import { jest } from '@jest/globals';

import UserDirectoryPage from '../../../../src/forum/components/UserDirectoryPage';
import UserDirectoryListState from '../../../../src/forum/states/UserDirectoryListState';

beforeAll(() => {
  bootstrapForum();
  app.boot();
  app.forum.pushAttributes({ userDirectoryDefaultSort: 'default' });

  // The page loads its first page of users on init; the toolbar doesn't need them.
  jest.spyOn(UserDirectoryListState.prototype, 'refreshParams').mockResolvedValue(undefined as never);

  // fof/mailing adds its "email everyone" button exactly like this.
  extend(UserDirectoryPage.prototype, 'actionItems', function (items) {
    items.add('fof-mailing', Button.component({ className: 'Button', icon: 'fas fa-envelope' }, 'Send Email'), 10);
  });
});

function withRequestedSort(sort: string, canSortByLastSeen: boolean, test: () => void): void {
  const getParams = jest.spyOn(UserDirectoryListState.prototype, 'getParams').mockReturnValue({ sort });
  const couldSortByLastSeen = app.forum.attribute<boolean>('userDirectoryCanSortByLastSeen');

  app.forum.pushAttributes({ userDirectoryCanSortByLastSeen: canSortByLastSeen });

  try {
    test();
  } finally {
    getParams.mockRestore();
    app.forum.pushAttributes({ userDirectoryCanSortByLastSeen: couldSortByLastSeen });
  }
}

function expectActiveSort(page: ReturnType<typeof mq>, sort: string): void {
  const label = `fof-user-directory.lib.sort.${sort}`;

  expect(page).toHaveElement(`.item-sort .Dropdown-toggle .Button-label:contains(${label})`);
  expect(page.first('.item-sort .Dropdown-toggle').getAttribute('aria-label')).toBe(
    `${label}, fof-user-directory.forum.page.sort_toggle_accessible_label`
  );
  expect(page.find('.item-sort [aria-current]')).toHaveLength(1);
  expect(page).toHaveElement(`.item-sort .Dropdown-menu li[aria-current="true"] .Button-label:contains(${label})`);
}

// The phone layout in toolbar.less targets these list items by key, and
// flattens both lists into one row, so their keys and nesting are its contract.
describe('UserDirectoryPage toolbar', () => {
  it('splits view controls and actions into their own lists', () => {
    const page = mq(UserDirectoryPage);

    expect(page).toHaveElement('.IndexPage-toolbar > ul.IndexPage-toolbar-view > li.item-sort .Dropdown');
    expect(page).toHaveElement('.IndexPage-toolbar > ul.IndexPage-toolbar-view > li.item-filterGroups .Dropdown');
    expect(page).toHaveElement('.IndexPage-toolbar > ul.IndexPage-toolbar-view > li.item-search .UserDirectorySearchInput');
    expect(page).toHaveElement('.IndexPage-toolbar > ul.IndexPage-toolbar-action > li.item-refresh .Button--icon');
    expect(page).toHaveElement('.IndexPage-toolbar > ul.IndexPage-toolbar-action > li.item-fof-mailing > .Button');
  });

  it('offers every sort in a dropdown labelled and marked with the active one', () => {
    const page = mq(UserDirectoryPage);
    const sortCount = Object.keys(new UserDirectoryListState({}, 1).sortMap()).length;

    expect(page.find('.item-sort .Dropdown-menu > li > button')).toHaveLength(sortCount);
    expectActiveSort(page, 'default');
  });

  it('gives the sort toggle the caret of the discussion list sort', () => {
    const page = mq(UserDirectoryPage);

    expect(page).toHaveElement('.item-sort .Dropdown-toggle > .Button-caret.fa-caret-down');
  });

  it.each([
    ['newest', false],
    ['seen_recent', true],
  ])('labels and marks %s when it is the active sort', (sort, canSortByLastSeen) => {
    withRequestedSort(sort, canSortByLastSeen, () => {
      const page = mq(UserDirectoryPage);

      expectActiveSort(page, sort);
    });
  });

  it.each(['seen_recent', 'constructor', 'toString', 'hasOwnProperty', '__proto__'])(
    'falls back to the default sort when %s is requested',
    (sort) => {
      withRequestedSort(sort, false, () => {
        const page = mq(UserDirectoryPage);

        expectActiveSort(page, 'default');
      });
    }
  );

  it('changes to the sort picked from the dropdown', () => {
    const changeParams = jest.spyOn(UserDirectoryPage.prototype, 'changeParams').mockImplementation(() => {});

    try {
      const page = mq(UserDirectoryPage);

      page.click('.item-sort .Dropdown-menu button:contains(fof-user-directory.lib.sort.newest)');

      expect(changeParams).toHaveBeenCalledWith('newest');
    } finally {
      changeParams.mockRestore();
    }
  });

  // A native select fires no change for the option it already holds, so re-picking it must not navigate.
  it('does nothing when the active sort is picked again', () => {
    const changeParams = jest.spyOn(UserDirectoryPage.prototype, 'changeParams').mockImplementation(() => {});

    try {
      const page = mq(UserDirectoryPage);

      page.click('.item-sort .Dropdown-menu li[aria-current="true"] > button');

      expect(changeParams).not.toHaveBeenCalled();
    } finally {
      changeParams.mockRestore();
    }
  });

  it('clears a requested sort the user cannot use when Default is picked', () => {
    const changeParams = jest.spyOn(UserDirectoryPage.prototype, 'changeParams').mockImplementation(() => {});

    try {
      withRequestedSort('seen_recent', false, () => {
        const page = mq(UserDirectoryPage);

        page.click('.item-sort .Dropdown-menu li[aria-current="true"] > button');

        expect(changeParams).toHaveBeenCalledWith('default');
      });
    } finally {
      changeParams.mockRestore();
    }
  });

  it('shows the group filter icon as the toggle caret, beside a label', () => {
    const page = mq(UserDirectoryPage);

    expect(page).toHaveElement('.item-filterGroups .Dropdown-toggle > .Button-label');
    expect(page).toHaveElement('.item-filterGroups .Dropdown-toggle > .Button-caret.fa-filter');
  });

  // Phones hide these labels visually; they remain the buttons' only names.
  it('keeps a text label on the buttons that become icon-only', () => {
    const page = mq(UserDirectoryPage);

    expect(page.first('.item-filterGroups .Dropdown-toggle .Button-label').textContent).toBeTruthy();
    expect(page.first('.item-fof-mailing .Button-label').textContent).toBe('Send Email');
  });

  it('gives the icon-only refresh button an accessible name', () => {
    const page = mq(UserDirectoryPage);

    expect(page).toHaveElementAttr('.item-refresh .Button', 'aria-label');
  });
});
