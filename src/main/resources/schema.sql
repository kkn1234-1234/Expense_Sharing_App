-- MySQL 8. Run the complete file in Workbench if manual setup is preferred.
USE expense_sharing;

CREATE TABLE IF NOT EXISTS member (
    id VARCHAR(36) PRIMARY KEY,
    email VARCHAR(200) NOT NULL UNIQUE,
    name VARCHAR(60) NOT NULL,
    hash VARCHAR(100) NOT NULL,
    admin BIT(1) NOT NULL DEFAULT b'0'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS member_region (
    member_id VARCHAR(36) PRIMARY KEY,
    currency CHAR(3) NOT NULL,
    zone VARCHAR(80) NOT NULL,
    FOREIGN KEY (member_id) REFERENCES member(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS item (
    id VARCHAR(36) PRIMARY KEY,
    owner_id VARCHAR(36) NOT NULL,
    version BIGINT NOT NULL,
    kind VARCHAR(16) NOT NULL,
    label VARCHAR(90) NOT NULL,
    category VARCHAR(40),
    account VARCHAR(36),
    amount DECIMAL(15,2) NOT NULL,
    saved DECIMAL(15,2),
    `date` DATE,
    cadence VARCHAR(16),
    anchor INT,
    budget_key VARCHAR(60),
    UNIQUE KEY uq_owner_item (owner_id, id),
    UNIQUE KEY uq_budget_month (owner_id, budget_key),
    KEY ix_activity (owner_id, kind, `date`),
    CONSTRAINT fk_member FOREIGN KEY (owner_id) REFERENCES member(id),
    CONSTRAINT fk_account FOREIGN KEY (owner_id, account) REFERENCES item(owner_id, id),
    CHECK (kind IN ('Account','Income','Expense','Budget','Goal','Reminder')),
    CHECK (kind = 'Account' OR amount > 0),
    CHECK ((kind IN ('Expense','Income','Reminder')) = (account IS NOT NULL)),
    CHECK ((kind = 'Budget') = (budget_key IS NOT NULL)),
    CHECK (kind <> 'Goal' OR (saved IS NOT NULL AND saved BETWEEN 0 AND amount))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS sharing_group (
    id CHAR(36) PRIMARY KEY,
    title VARCHAR(80) NOT NULL,
    owner_id VARCHAR(36) NOT NULL,
    currency CHAR(3) NOT NULL,
    created_at TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP(3),
    FOREIGN KEY (owner_id) REFERENCES member(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS group_person (
    id CHAR(36) PRIMARY KEY,
    group_id CHAR(36) NOT NULL,
    member_id VARCHAR(36),
    nickname VARCHAR(60) NOT NULL,
    invite_hash CHAR(64) UNIQUE,
    expires_at DATETIME,
    joined_order BIGINT AUTO_INCREMENT UNIQUE,
    UNIQUE (group_id,member_id),
    UNIQUE (group_id,nickname),
    UNIQUE (group_id,id),
    FOREIGN KEY (member_id) REFERENCES member(id),
    FOREIGN KEY (group_id) REFERENCES sharing_group(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS group_event (
    id CHAR(36) PRIMARY KEY,
    group_id CHAR(36) NOT NULL,
    sequence_no BIGINT AUTO_INCREMENT UNIQUE,
    actor CHAR(36) NOT NULL,
    sender CHAR(36) NOT NULL,
    recipient CHAR(36),
    kind VARCHAR(16) NOT NULL,
    body VARCHAR(1000) NOT NULL,
    cents BIGINT NOT NULL DEFAULT 0,
    spent_on DATE,
    status VARCHAR(16) NOT NULL DEFAULT 'active',
    created_at TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP(3),
    INDEX (group_id,sequence_no),
    FOREIGN KEY (group_id,actor) REFERENCES group_person(group_id,id),
    FOREIGN KEY (group_id,sender) REFERENCES group_person(group_id,id),
    FOREIGN KEY (group_id,recipient) REFERENCES group_person(group_id,id),
    CHECK (cents >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS group_share (
    event_id CHAR(36) NOT NULL,
    person_id CHAR(36) NOT NULL,
    cents BIGINT NOT NULL,
    PRIMARY KEY(event_id,person_id),
    FOREIGN KEY (event_id) REFERENCES group_event(id),
    FOREIGN KEY (person_id) REFERENCES group_person(id),
    CHECK (cents >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS google_identity (
    subject_id VARCHAR(255) PRIMARY KEY,
    member_id VARCHAR(36) NOT NULL UNIQUE,
    FOREIGN KEY (member_id) REFERENCES member(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
