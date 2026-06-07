"use strict";

HiberTab.operationQueue = Promise.resolve();

HiberTab.enqueueOperation = function enqueueOperation(operation) {
  const run = HiberTab.operationQueue.then(operation, operation);
  HiberTab.operationQueue = run.catch(() => {
    // Keep the queue alive after a failed operation.
  });
  return run;
};

HiberTab.logError = function logError(error) {
  console.error("HiberTab:", error);
};
