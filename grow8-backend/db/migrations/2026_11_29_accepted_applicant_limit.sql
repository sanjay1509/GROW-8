-- Keep the pending applicant pool unlimited; applicant_limit caps accepted rows.
-- Run with `make migrate-applicant-limit` against an existing local database.

DROP TRIGGER IF EXISTS trg_application_bi;
DROP TRIGGER IF EXISTS trg_application_bu;
DROP PROCEDURE IF EXISTS grow8_require_application_capacity;

DELIMITER $$

CREATE PROCEDURE grow8_require_application_capacity(
    IN p_application_id INT UNSIGNED,
    IN p_opportunity_id INT UNSIGNED,
    IN p_submitted_at DATETIME,
    IN p_check_window BOOLEAN,
    IN p_new_status VARCHAR(20)
)
BEGIN
    DECLARE v_status VARCHAR(20);
    DECLARE v_deadline DATETIME;
    DECLARE v_limit SMALLINT UNSIGNED;
    DECLARE v_accepted INT UNSIGNED;
    DECLARE v_found BOOLEAN DEFAULT TRUE;
    DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_found = FALSE;

    SELECT status, application_deadline, applicant_limit
      INTO v_status, v_deadline, v_limit
      FROM opportunity
     WHERE opportunity_id = p_opportunity_id
       FOR UPDATE;

    IF v_found THEN
        IF p_check_window AND v_status <> 'open' THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'application_closed: opportunity is not open for applications';
        END IF;
        IF p_check_window AND p_submitted_at > v_deadline THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'application_deadline_passed: submitted after the application deadline';
        END IF;

        IF p_new_status = 'accepted' THEN
            SELECT COUNT(*) INTO v_accepted
              FROM application
             WHERE opportunity_id = p_opportunity_id
               AND status = 'accepted'
               AND application_id <> COALESCE(p_application_id, 0)
               FOR SHARE;

            IF v_limit IS NOT NULL AND v_accepted >= v_limit THEN
                SIGNAL SQLSTATE '45000'
                    SET MESSAGE_TEXT = 'applicant_limit_reached: opportunity has no accepted places left';
            END IF;
        END IF;
    END IF;
END $$

CREATE TRIGGER trg_application_bi BEFORE INSERT ON application FOR EACH ROW
BEGIN
    CALL grow8_require_application_identity(
        NULL, NEW.opportunity_id, NULL, NEW.contributor_id, NULL, NEW.submitted_at,
        NULL, NEW.status);
    IF NEW.status IN ('pending', 'accepted') THEN
        CALL grow8_require_application_capacity(
            NULL, NEW.opportunity_id, NEW.submitted_at, TRUE, NEW.status);
    END IF;
END $$

CREATE TRIGGER trg_application_bu BEFORE UPDATE ON application FOR EACH ROW
BEGIN
    CALL grow8_require_application_identity(
        OLD.opportunity_id, NEW.opportunity_id, OLD.contributor_id, NEW.contributor_id,
        OLD.submitted_at, NEW.submitted_at, OLD.status, NEW.status);
    CALL grow8_require_application_status_change_allowed(
        OLD.application_id, OLD.status, NEW.status);
    IF OLD.status IN ('rejected', 'withdrawn') AND NEW.status = 'pending' THEN
        CALL grow8_require_application_capacity(
            NEW.application_id, NEW.opportunity_id, NEW.submitted_at, TRUE, NEW.status);
    ELSEIF NEW.status = 'accepted' AND OLD.status <> 'accepted' THEN
        CALL grow8_require_application_capacity(
            NEW.application_id, NEW.opportunity_id, NEW.submitted_at, FALSE, NEW.status);
    END IF;
END $$

DELIMITER ;
