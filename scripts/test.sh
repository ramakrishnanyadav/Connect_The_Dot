#!/usr/bin/env bash

# Wait for API to be ready
echo "Waiting for API to be healthy..."
while ! curl -sf http://localhost/api/health > /dev/null; do
  sleep 2
done
echo "API is healthy!"

FAILURES=0

run_test() {
  local test_name="$1"
  shift
  echo -e "\n--- $test_name ---"
  
  if "$@"; then
    echo "✓ PASS"
  else
    echo "✗ FAIL"
    FAILURES=$((FAILURES + 1))
  fi
}

echo -e "\nRunning test suite..."

run_test "Checking Health" curl -s http://localhost/api/health 

echo -e "\n--- Creating Metadata... ---"
RES=$(curl -s -X POST -H "Content-Type: application/json" \
  -d '{"title": "Test Integration", "description": "Automated test record"}' \
  http://localhost/api/metadata)

echo "$RES" | python3 -m json.tool || { echo "✗ FAIL: Invalid JSON response"; FAILURES=$((FAILURES + 1)); }

ID=$(echo "$RES" | python3 -c 'import sys, json; print(json.load(sys.stdin).get("data", {}).get("_id", ""))' 2>/dev/null)

if [ -z "$ID" ]; then
    echo "✗ FAIL: Could not extract ID from metadata response"
    FAILURES=$((FAILURES + 1))
else
    echo "✓ PASS: Created Metadata with ID $ID"
fi

run_test "Fetching Metadata List" curl -sf http://localhost/api/metadata > /dev/null

echo -e "\n--- Uploading Dummy File ---"
echo "Hello MinIO" > /tmp/dummy.txt
UPLOAD_RES=$(curl -sf -X POST -F "file=@/tmp/dummy.txt" -F "title=Dummy File" http://localhost/api/upload-file 2>/dev/null)

if [ $? -eq 0 ] && [ -n "$UPLOAD_RES" ]; then
    echo "✓ PASS: File Upload"
    FILE_ID=$(echo "$UPLOAD_RES" | python3 -c 'import sys, json; print(json.load(sys.stdin).get("data", {}).get("id", ""))' 2>/dev/null)
    if [ -n "$FILE_ID" ]; then
        run_test "Get File by Metadata ID" curl -sf "http://localhost/api/get-file?id=$FILE_ID" > /dev/null
    fi
else
    echo "✗ FAIL: File Upload"
    FAILURES=$((FAILURES + 1))
fi

if [ -n "$ID" ]; then
    run_test "Cleaning Up Test Metadata ($ID)" curl -sf -X DELETE http://localhost/api/metadata/$ID > /dev/null
fi

echo -e "\n--- Test Summary ---"
if [ "$FAILURES" -eq 0 ]; then
  echo "All tests passed successfully!"
  exit 0
else
  echo "$FAILURES test(s) failed."
  exit 1
fi
