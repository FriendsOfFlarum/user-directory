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

  it('offers every sort in a dropdown labelled and checked with the active one', () => {
    const page = mq(UserDirectoryPage);
    const sortCount = Object.keys(new UserDirectoryListState({}, 1).sortMap()).length;

    expect(page).toHaveElement('.item-sort .Dropdown-toggle .Button-label:contains(fof-user-directory.lib.sort.default)');
    expect(page.find('.item-sort .Dropdown-menu > li > button')).toHaveLength(sortCount);
    expect(page.find('.item-sort .Dropdown-menu .fa-check')).toHaveLength(1);
    expect(page).toHaveElement('.item-sort .Dropdown-menu button[active] .Button-icon.fa-check');
    expect(page).toHaveElement('.item-sort .Dropdown-menu button[active] .Button-label:contains(fof-user-directory.lib.sort.default)');
    expect(page.first('.item-sort .Dropdown-toggle').getAttribute('aria-label')).toContain(
      'fof-user-directory.forum.page.sort_toggle_accessible_label'
    );
  });

  it('gives the sort toggle the caret of the discussion list sort', () => {
    const page = mq(UserDirectoryPage);

    expect(page).toHaveElement('.item-sort .Dropdown-toggle > .Button-caret.fa-caret-down');
  });

  it('marks only the active sort option with aria-current', () => {
    const page = mq(UserDirectoryPage);

    expect(page.find('.item-sort [aria-current]')).toHaveLength(1);
    expect(page).toHaveElement('.item-sort .Dropdown-menu li[aria-current="true"] > button[active]');
  });

  it('labels the toggle with a non-default active sort', () => {
    const getParams = jest.spyOn(UserDirectoryListState.prototype, 'getParams').mockReturnValue({ sort: 'newest' });

    try {
      const page = mq(UserDirectoryPage);

      expect(page).toHaveElement('.item-sort .Dropdown-toggle .Button-label:contains(fof-user-directory.lib.sort.newest)');
      expect(page).toHaveElement('.item-sort .Dropdown-menu li[aria-current="true"] .Button-label:contains(fof-user-directory.lib.sort.newest)');
    } finally {
      getParams.mockRestore();
    }
  });

  it.each(['seen_recent', 'constructor', 'toString', 'hasOwnProperty', '__proto__'])(
    'falls back to the default sort when %s is requested',
    (sort) => {
      const getParams = jest.spyOn(UserDirectoryListState.prototype, 'getParams').mockReturnValue({ sort });

      try {
        let page;

        expect(() => (page = mq(UserDirectoryPage))).not.toThrow();

        expect(page).toHaveElement('.item-sort .Dropdown-toggle .Button-label:contains(fof-user-directory.lib.sort.default)');
        expect(page.find('.item-sort .Dropdown-menu .fa-check')).toHaveLength(1);
        expect(page).toHaveElement('.item-sort .Dropdown-menu button[active] .Button-label:contains(fof-user-directory.lib.sort.default)');
      } finally {
        getParams.mockRestore();
      }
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

  // Re-applying the active sort would rebuild q from the filters alone, dropping a free-text search.
  it('does nothing when the active sort is picked again', () => {
    const changeParams = jest.spyOn(UserDirectoryPage.prototype, 'changeParams').mockImplementation(() => {});

    try {
      const page = mq(UserDirectoryPage);

      page.click('.item-sort .Dropdown-menu button[active]');

      expect(changeParams).not.toHaveBeenCalled();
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
