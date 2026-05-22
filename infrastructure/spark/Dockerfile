FROM bitnami/spark:3.5

USER root

# Pre-download Delta Lake + S3A JARs so jobs don't download at runtime
RUN mkdir -p /tmp/jars && \
    curl -fSL -o /tmp/jars/delta-spark.jar \
      "https://repo1.maven.org/maven2/io/delta/delta-spark_2.12/3.2.0/delta-spark_2.12-3.2.0.jar" && \
    curl -fSL -o /tmp/jars/delta-storage.jar \
      "https://repo1.maven.org/maven2/io/delta/delta-storage/3.2.0/delta-storage-3.2.0.jar" && \
    curl -fSL -o /tmp/jars/hadoop-aws.jar \
      "https://repo1.maven.org/maven2/org/apache/hadoop/hadoop-aws/3.3.4/hadoop-aws-3.3.4.jar" && \
    curl -fSL -o /tmp/jars/aws-java-sdk-bundle.jar \
      "https://repo1.maven.org/maven2/com/amazonaws/aws-java-sdk-bundle/1.12.262/aws-java-sdk-bundle-1.12.262.jar" && \
    cp /tmp/jars/*.jar /opt/bitnami/spark/jars/ && \
    rm -rf /tmp/jars

COPY spark-defaults.conf /opt/bitnami/spark/conf/spark-defaults.conf

USER 1001
