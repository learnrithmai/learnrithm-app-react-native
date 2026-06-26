#!/bin/bash
cd "$(dirname "$0")"
npm test -- src/i18n/__tests__/i18n.test.ts --no-coverage --detectOpenHandles --forceExit