# Proposal

## Why

Users need a convenient way to share their recipes with people outside the
application and to use them on paper or as PDFs while cooking.

## What Changes

- Let owners enable or disable a private-link-accessible, read-only view of each
  recipe. Re-enabling sharing creates a new link and leaves old links invalid.
- Show the latest saved recipe on each public page load, including its details
  and image, using the application layout and theme selector but no account,
  navigation, printing, editing, deletion, or sharing controls.
- Remove image metadata from publicly served images without changing the saved
  original.
- Provide a cooking-oriented print layout and use the browser print dialog for
  printing or saving as PDF.
- Print the title, subtitle, tags, rating, difficulty, image, servings, times,
  ingredients, preparation, and source, omitting the category. Align the image
  to the left and retain visual cues from the reading view.

## Capabilities

### New Capabilities

- `recipe-sharing`: Owner-controlled link sharing and cooking-oriented print
  output for individual recipes.

### Modified Capabilities

- `recipe-management`: Permit explicitly shared recipes and their images to be
  read through the public sharing interface without weakening owner-only editing.
- `application-deployment`: Permit the narrow public sharing interface while
  retaining protection for private recipe APIs and synchronization.

## Impact

- Recipe reading views, print styling, public routes, image delivery, database
  schema and generated migrations, and owner-controlled sharing operations.
- Public reachability and proxy configuration may need deployment attention.
- Tests and documentation need to cover sharing, revocation, privacy, and print
  behavior.
