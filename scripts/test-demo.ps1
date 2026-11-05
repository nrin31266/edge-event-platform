$ErrorActionPreference = "Stop"

$baseUrl = "http://localhost:5173"

function Assert-Condition {
    param(
        [bool]$Condition,
        [string]$Message
    )

    if (-not $Condition) {
        throw $Message
    }
}

function Invoke-JsonRequest {
    param(
        [string]$Method,
        [string]$Uri,
        [object]$Body = $null
    )

    $params = @{
        Method = $Method
        Uri = $Uri
        ContentType = "application/json"
    }

    if ($null -ne $Body) {
        $params.Body = $Body | ConvertTo-Json -Compress
    }

    return Invoke-RestMethod @params
}

Write-Host "Running local Event and Registration API smoke test..."

$health = Invoke-JsonRequest -Method "GET" -Uri "$baseUrl/api/health/db"
Assert-Condition ($health.status -eq "healthy") "D1 health check did not return healthy."

$eventsResponse = Invoke-JsonRequest -Method "GET" -Uri "$baseUrl/api/events"
$event = $eventsResponse.events | Where-Object { $_.remainingSpots -gt 1 } | Select-Object -First 1
Assert-Condition ($null -ne $event) "No published seed event was found. Run pnpm db:prepare:local first."

$suffix = [Guid]::NewGuid().ToString("N").Substring(0, 12)
$registration = @{
    attendeeName = "Local Demo"
    attendeeEmail = "local-demo-$suffix@example.test"
    attendeePhone = "+84901234567"
}

$registrationResponse = Invoke-JsonRequest `
    -Method "POST" `
    -Uri "$baseUrl/api/events/$($event.id)/register" `
    -Body $registration

Assert-Condition (-not [string]::IsNullOrWhiteSpace($registrationResponse.ticketCode)) "Registration response did not include a ticket code."

$ticket = Invoke-JsonRequest `
    -Method "GET" `
    -Uri "$baseUrl/api/tickets/$($registrationResponse.ticketCode)?token=$($registrationResponse.rawToken)"

Assert-Condition ($ticket.ticketCode -eq $registrationResponse.ticketCode) "Ticket lookup did not succeed."

$duplicateWasRejected = $false
try {
    Invoke-JsonRequest `
        -Method "POST" `
        -Uri "$baseUrl/api/events/$($event.id)/register" `
        -Body $registration | Out-Null
} catch {
    $duplicateWasRejected = [int]$_.Exception.Response.StatusCode -eq 409 -and
        ($_.ErrorDetails.Message | ConvertFrom-Json).error.code -eq "REGISTRATION_EXISTS"
}

Assert-Condition $duplicateWasRejected "Duplicate registration was accepted."

Write-Host "Smoke test passed: D1 health, public event discovery, registration, ticket lookup, and duplicate rejection."
