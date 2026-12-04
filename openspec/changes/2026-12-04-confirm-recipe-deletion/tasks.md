# Tasks

## 1. Recipe deletion confirmation

- [ ] 1.1 Add the recipe confirmation dialog and focused tests proving that it
  identifies the selected recipe, initially focuses the cancel action, leaves
  the recipe unchanged on cancel, and deletes only the selected ID after
  confirmation; verify confirmed deletion failures remain visible and run
  `npm run test -- src/components/recipes/RecipesPage.test.tsx`.
