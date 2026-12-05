# Tasks

## 1. Recipe list views

- [x] 1.1 Add the tile/list switch with tiles as the initial view, and show each recipe's title, category, rating, difficulty, and image or placeholder in both layouts; verify both layouts and the default are covered by focused recipe-list tests.
- [x] 1.2 Remove the introductory recipe-list text; verify the focused test confirms it is absent.

## 2. Recipe filters

- [x] 2.1 Add session-local category, difficulty, minimum-rating, and tag filters; combine active filters with AND, include descendant categories, and require all selected tags; verify focused tests cover combined filters, category descendants, unrated recipes, and multiple tags.

## 3. Recipe list controls

- [x] 3.1 Add title-ascending sorting by default and rating-descending sorting with unrated recipes last; omit newest sorting because recipes have no creation timestamp, and verify ordering with focused tests.
- [x] 3.2 Replace the text view controls with accessible tile/list icon buttons beside the sort control; verify both buttons switch layouts.
- [x] 3.3 Place filters in a collapsed-by-default expandable panel with an active-filter count and clear-all action; verify panel and reset behavior with focused tests.

## 4. Refine recipe list controls

- [x] 4.1 Replace the sort selector with an accessible radio menu using a plain trigger and dropdown indicator; verify selection and ordering.
- [x] 4.2 Use a plain filter trigger, show the filter count and "Filter zurücksetzen" action only when filters are active, and style the expanded filter panel with top and bottom borders and no contrasting background; verify the controls and reset behavior.
- [x] 4.3 Support multiple category and difficulty checkbox selections with OR within each group, preserve AND between filter groups and selected tags, and replace the minimum-rating selector with a single-choice radio group; verify multi-selection, descendant categories, threshold matching, and combined filters.
- [x] 4.4 Replace the image placeholder text with a neutral, accessible icon; verify both recipe layouts.

## 5. Polish filters and sorting

- [x] 5.1 Add title-descending and rating-ascending sort choices, keeping unrated recipes last in both rating directions; verify all sort orders with focused tests.
- [x] 5.2 Increase top spacing in the filter panel, use consistent headings with "Bewertung" for the rating group, and render lightweight outline-variant checkboxes and radios.

## 6. Refine rating controls and verification

- [x] 6.1 Remove the "Alle Bewertungen" option, start with no rating selected, and clear the rating with the existing reset action; display the no-tags message in smaller text and verify filter behavior.
- [x] 6.2 Fix the account deletion test's inaccessible background-field assertion and format the README; run the applicable checks.

## 7. Align filter columns

- [x] 7.1 Match the spacing between filter headings and their first option to the tags empty-state text, including when tags are available.

## 8. Increase filter heading spacing

- [x] 8.1 Increase the space between the category, difficulty, and rating headings and their options without changing the tags spacing.
