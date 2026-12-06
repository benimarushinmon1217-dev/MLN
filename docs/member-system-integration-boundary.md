# Public Website and Private Member System Boundary

## Current responsibilities

- **Public website:** public company information, products/services, public bulletins, contact presentation, and the separate staff CMS.
- **Corporate CMS:** invited staff authentication, content/media workflow, and approved inquiry operations for the public website.
- **MLN IT member system:** existing member authentication, private member records, dashboards, and member transactions. It remains outside this repository and this project’s authorization.

The public website does not currently connect to, authenticate against, synchronize with, or store data from the member system. Member Login and Sign Up remain unconnected/disabled until MLN IT provides an approved integration design.

## Private information that must stay outside this project

Do not copy member credentials, profiles, private transactions, APIs, database schemas, session tokens, or account data into the corporate website/CMS. Do not probe endpoints or attempt member authentication.

## Any future integration requires separate approval

MLN IT and management must define the approved use case, system owner, identity/session boundary, APIs, data minimization, security and privacy reviews, failure behavior, support ownership, and acceptance tests. No SSO, account synchronization, shared credentials, or data movement is authorized by this document.
