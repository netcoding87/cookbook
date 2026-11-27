# Proposal

## Why

The authentication screen needs a more welcoming, cookbook-oriented appearance.
Users also need to choose an appearance before signing in and keep it throughout
the application.

## What Changes

- Redesign authentication as a responsive two-column layout with the form on
  the left and a locally replaceable food image on the right.
- Hide the image on small screens while retaining all existing authentication
  and verification flows.
- Offer system, light, and dark appearance choices before and after sign-in,
  defaulting to system and persisting the choice in the current browser.
- Replace green primary actions with a cohesive terracotta palette throughout
  the application, while retaining semantic success and destructive colors.

## Capabilities

### New Capabilities

- `appearance-preferences`: Application-wide appearance selection and
  browser-local persistence.

### Modified Capabilities

- `user-auth`: Responsive authentication presentation with a replaceable
  image, preserving the existing authentication flows.

## Impact

- Authentication page and authenticated application controls.
- Shared Chakra UI styling and existing next-themes integration.
- A local image asset and documentation explaining how to replace it.
- No authentication API or account data model changes are intended.
