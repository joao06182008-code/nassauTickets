# Diagrama de Classes UML

O diagrama abaixo representa as classes e estruturas de domínio, enumerações e serviços que compõem o núcleo do **nassauTickets**, alinhadas ao modelo relacional e aos módulos em `backend/src/`.

```mermaid
classDiagram
    direction TB

    class TicketType {
        +String code
        +String label
        +String description
        +int priorityWeight
    }

    class DailySequence {
        +Date referenceDate
        +String typeCode
        +int lastNumber
        +nextCode(shortDate) String
    }

    class User {
        +int id
        +String name
        +String registration
        +String email
        -String passwordHash
        +UserRole role
        +boolean active
        +DateTime createdAt
    }

    class Desk {
        +int id
        +int number
        +String label
        +boolean active
        +int attendantId
    }

    class Ticket {
        +long id
        +String number
        +String typeCode
        +Date referenceDate
        +int sequence
        +TicketStatus status
        +int callCount
        +int deskId
        +int attendantId
        +DateTime issuedAt
        +DateTime firstCalledAt
        +DateTime secondCalledAt
        +DateTime startedAt
        +DateTime finishedAt
        +waitSeconds() int
        +serviceSeconds() int
    }

    class CallAudit {
        +long id
        +long ticketId
        +int attendantId
        +int deskId
        +AuditEvent event
        +DateTime occurredAt
    }

    class UserRole {
        <<enumeration>>
        ATENDENTE
        GESTOR
    }

    class TicketStatus {
        <<enumeration>>
        EMITIDA
        AGUARDANDO
        CHAMADA
        CHAMADA_NOVAMENTE
        EM_ATENDIMENTO
        ATENDIDA
        NAO_COMPARECEU
        DESCARTADA
    }

    class AuditEvent {
        <<enumeration>>
        EMISSAO
        CHAMADA
        CHAMADA_NOVAMENTE
        INICIO_ATENDIMENTO
        FINALIZACAO
        NAO_COMPARECEU
        DESCARTADA
    }

    class QueueService {
        <<service>>
        +getPriorityOrder(lastCalledType) String[]
        +getDeskState(pool, attendantId) DeskState
        +callNextTicket(pool, attendantId, deskId) Ticket
        +transitionTicket(pool, ticketId, attendantId, action) Ticket
    }

    class AdminService {
        <<service>>
        +listUsers(pool) User[]
        +createUser(pool, data) User
        +updateUser(pool, userId, payload, actorId) User
        +listDesks(pool) Desk[]
        +createDesk(pool, data) Desk
        +updateDesk(pool, deskId, payload) Desk
        +listTicketTypes(pool) TicketType[]
        +updateTicketType(pool, code, payload) TicketType
        +discardPendingTickets(pool, actorId) DiscardResult
    }

    class ReportService {
        <<service>>
        +resolvePeriod(mode, date, month) Period
        +getPeriodReport(pool, filters) PeriodReport
        +aggregateReportData(period, tickets, audit) PeriodReport
    }

    TicketType "1" --> "0..*" DailySequence : controla
    TicketType "1" --> "0..*" Ticket : classifica
    User "0..1" --> "0..*" Desk : opera
    User "0..1" --> "0..*" Ticket : atende
    Desk "0..1" --> "0..*" Ticket : localiza
    Ticket "1" *-- "1..*" CallAudit : registra
    User ..> UserRole
    Ticket ..> TicketStatus
    CallAudit ..> AuditEvent
    QueueService ..> Ticket : orquestra fila
    QueueService ..> CallAudit : grava eventos
    AdminService ..> User : gerencia
    AdminService ..> Desk : gerencia
    AdminService ..> TicketType : configura
    ReportService ..> Ticket : consolida TM
    ReportService ..> CallAudit : audita
```
