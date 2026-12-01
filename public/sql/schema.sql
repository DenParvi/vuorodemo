-- Vuorodemo: tietokantarakenne (MySQL 5.7+ / MariaDB)

CREATE TABLE IF NOT EXISTS workers (
    id            VARCHAR(10)  NOT NULL PRIMARY KEY,
    first_name    VARCHAR(50)  NOT NULL,
    last_name     VARCHAR(50)  NOT NULL,
    login         VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role          ENUM('tyontekija', 'yritys') NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS orders (
    id          INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    work_date   DATE         NOT NULL,
    start_hour  TINYINT UNSIGNED NOT NULL,
    duration    TINYINT UNSIGNED NOT NULL,
    type        VARCHAR(20)  NOT NULL,
    area        SMALLINT UNSIGNED NOT NULL,
    dirt        VARCHAR(20)  NOT NULL,
    address     VARCHAR(150) NOT NULL,
    district    VARCHAR(60)  NOT NULL DEFAULT '',
    customer    VARCHAR(100) NOT NULL,
    phone       VARCHAR(40)  NOT NULL,
    comment     VARCHAR(500) NOT NULL DEFAULT '',
    done        TINYINT(1)   NOT NULL DEFAULT 0,
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_date (work_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Työn tekijät. worker_id voi olla myös vierastyöntekijä ('vieras-...').
CREATE TABLE IF NOT EXISTS order_workers (
    order_id    INT UNSIGNED NOT NULL,
    worker_id   VARCHAR(40)  NOT NULL,
    assigned_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (order_id, worker_id),
    INDEX idx_worker (worker_id),
    CONSTRAINT fk_ow_order FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS meta (
    k VARCHAR(40)  NOT NULL PRIMARY KEY,
    v VARCHAR(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
