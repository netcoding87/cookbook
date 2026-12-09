# application-installation Specification

## Purpose

Make the application installable as a progressive web app on smartphones and
desktops, with a standalone app experience, a complete icon set, and a service
worker whose caching never covers authenticated or shared content.

## Requirements

### Requirement: Installable application

The system SHALL serve a web app manifest with the application name, standalone
display mode, theme and background colors matching the application theme, and
the required icon entries, so that supporting browsers offer installation to
the home screen or desktop.

#### Scenario: Install prompt on a supporting browser

- **WHEN** a user opens the application in a browser that supports PWA
  installation
- **THEN** the browser recognizes the application as installable and offers an
  installation option

#### Scenario: Installed app opens standalone

- **WHEN** the user opens the installed application from the home screen
- **THEN** the application opens in a standalone window without browser tab
  chrome

### Requirement: Application icon set

The system SHALL provide application icons derived from the Cookbook brand
mark, including standard and maskable icons for Android, a home-screen icon for
iOS, and a favicon, each referenced from the document head or the manifest.

#### Scenario: Android home-screen icon

- **WHEN** the application is installed on an Android device
- **THEN** the home screen shows the Cookbook icon, and launchers that apply
  icon masks render it without clipped content

#### Scenario: iOS home-screen icon

- **WHEN** the application is added to the home screen on iOS
- **THEN** the home screen shows the Cookbook icon instead of a page screenshot

### Requirement: Service worker lifecycle

The system SHALL register a service worker in production that precaches static
build assets and activates new versions automatically so users receive updates
without manual intervention.

#### Scenario: Static assets served from the cache

- **WHEN** a returning user loads the application after a prior visit
- **THEN** precached static assets are served from the service worker cache
  instead of being re-downloaded

#### Scenario: New deployment reaches installed clients

- **WHEN** a new application version is deployed and the user revisits or
  reopens the app
- **THEN** the updated service worker activates and subsequent loads use the
  new version's assets

### Requirement: Caching boundaries

The service worker SHALL NOT cache authenticated API responses, recipe
synchronization responses, or shared-recipe pages, images, and API responses.
These requests MUST always be forwarded to the network so the existing
no-store guarantees remain effective.

#### Scenario: Authenticated responses bypass the cache

- **WHEN** the application requests authenticated APIs or the recipe
  synchronization stream
- **THEN** the service worker forwards the request to the network and stores no
  response in its caches

#### Scenario: Shared recipe content bypasses the cache

- **WHEN** a visitor opens a shared recipe link, its API responses, or its
  images
- **THEN** the service worker stores none of these responses in its caches

#### Scenario: No recipe data while offline

- **WHEN** the installed application is opened without network connectivity
- **THEN** no recipe or shared-recipe data is served from the service worker
  cache
